import { CaptureContext, SelectionInfo, CaptureType } from './types';

function getXPath(element: Element): string {
  if (element.id) {
    return `//*[@id="${element.id}"]`;
  }

  const parts: string[] = [];
  let current: Element | null = element;

  while (current && current.nodeType === Node.ELEMENT_NODE) {
    let index = 1;
    let sibling: Element | null = current.previousElementSibling;

    while (sibling) {
      if (sibling.tagName === current.tagName) {
        index++;
      }
      sibling = sibling.previousElementSibling;
    }

    const tagName = current.tagName.toLowerCase();
    const part = index > 1 ? `${tagName}[${index}]` : tagName;
    parts.unshift(part);
    current = current.parentElement;
  }

  return '/' + parts.join('/');
}

function extractContext(selection: Selection, range: Range): CaptureContext {
  const container = range.commonAncestorContainer;
  let parentElement: Element | null = null;

  if (container.nodeType === Node.ELEMENT_NODE) {
    parentElement = container as Element;
  } else {
    parentElement = container.parentElement;
  }

  if (!parentElement) {
    return {
      beforeText: '',
      afterText: '',
      parentTag: '',
      parentText: '',
    };
  }

  let contextElement: Element | null = parentElement;
  const blockTags = ['P', 'DIV', 'ARTICLE', 'SECTION', 'LI', 'TD', 'TH', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE'];
  
  while (contextElement && !blockTags.includes(contextElement.tagName)) {
    contextElement = contextElement.parentElement;
  }

  const finalElement = contextElement || parentElement;
  const fullText = finalElement.textContent || '';
  const selectedText = selection.toString();

  const selectedStart = fullText.indexOf(selectedText);
  let beforeText = '';
  let afterText = '';

  if (selectedStart !== -1) {
    const contextLength = 100;
    beforeText = fullText.substring(Math.max(0, selectedStart - contextLength), selectedStart);
    afterText = fullText.substring(
      selectedStart + selectedText.length,
      Math.min(fullText.length, selectedStart + selectedText.length + contextLength)
    );
  }

  return {
    beforeText: beforeText.trim(),
    afterText: afterText.trim(),
    parentTag: finalElement.tagName.toLowerCase(),
    parentText: (finalElement.textContent || '').substring(0, 500),
    xpath: getXPath(finalElement),
  };
}

function extractImageContext(element: HTMLImageElement): CaptureContext {
  const parent = element.parentElement;
  let parentText = '';
  let beforeText = '';
  let afterText = '';

  if (parent) {
    parentText = (parent.textContent || '').substring(0, 500);
    const prevSibling = element.previousElementSibling;
    const nextSibling = element.nextElementSibling;
    
    if (prevSibling) {
      beforeText = (prevSibling.textContent || '').substring(0, 100);
    }
    if (nextSibling) {
      afterText = (nextSibling.textContent || '').substring(0, 100);
    }
  }

  return {
    beforeText: beforeText.trim(),
    afterText: afterText.trim(),
    parentTag: parent ? parent.tagName.toLowerCase() : '',
    parentText,
    xpath: parent ? getXPath(parent) : undefined,
  };
}

function extractLinkContext(element: HTMLAnchorElement): CaptureContext {
  const parent = element.parentElement;
  let parentText = '';
  let beforeText = '';
  let afterText = '';

  if (parent) {
    const fullText = parent.textContent || '';
    const linkText = element.textContent || '';
    const linkStart = fullText.indexOf(linkText);

    parentText = fullText.substring(0, 500);

    if (linkStart !== -1) {
      beforeText = fullText.substring(Math.max(0, linkStart - 100), linkStart);
      afterText = fullText.substring(
        linkStart + linkText.length,
        Math.min(fullText.length, linkStart + linkText.length + 100)
      );
    }
  }

  return {
    beforeText: beforeText.trim(),
    afterText: afterText.trim(),
    parentTag: parent ? parent.tagName.toLowerCase() : '',
    parentText,
    xpath: parent ? getXPath(parent) : undefined,
  };
}

function getSelectionInfo(): SelectionInfo | null {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed) {
    return null;
  }

  const range = selection.getRangeAt(0);
  const selectedText = selection.toString().trim();

  if (!selectedText) {
    return null;
  }

  const context = extractContext(selection, range);

  return {
    type: 'text',
    content: selectedText,
    context,
  };
}

function getImageInfo(element: HTMLImageElement): SelectionInfo {
  const context = extractImageContext(element);

  return {
    type: 'image',
    content: element.alt || element.src,
    imageUrl: element.src,
    alt: element.alt || '',
    width: element.naturalWidth || element.width,
    height: element.naturalHeight || element.height,
    context,
  };
}

function getLinkInfo(element: HTMLAnchorElement): SelectionInfo {
  const context = extractLinkContext(element);

  return {
    type: 'link',
    content: element.href,
    linkUrl: element.href,
    linkText: element.textContent || '',
    context,
  };
}

let lastRightClickedElement: Element | null = null;

document.addEventListener('contextmenu', (event) => {
  lastRightClickedElement = event.target as Element;
}, true);

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.action === 'getSelectionInfo') {
    const selectionInfo = getSelectionInfo();
    sendResponse({ selectionInfo });
    return true;
  }

  if (message.action === 'getRightClickInfo') {
    if (!lastRightClickedElement) {
      sendResponse({ selectionInfo: null });
      return true;
    }

    const element = lastRightClickedElement;
    let selectionInfo: SelectionInfo | null = null;

    if (element instanceof HTMLImageElement) {
      selectionInfo = getImageInfo(element);
    } else if (element instanceof HTMLAnchorElement) {
      selectionInfo = getLinkInfo(element);
    } else {
      const selection = window.getSelection();
      if (selection && !selection.isCollapsed) {
        selectionInfo = getSelectionInfo();
      }
    }

    sendResponse({ selectionInfo });
    return true;
  }

  if (message.action === 'getPageInfo') {
    sendResponse({
      title: document.title,
      url: window.location.href,
    });
    return true;
  }

  return false;
});

export {};
