import { SelectionInfo, ImageInfo, LinkInfo } from './types.js';

interface SelectionWithLink {
  type: 'text' | 'link';
  data: SelectionInfo | LinkInfo;
}

class ContentExtractor {
  private static readonly MAX_CONTEXT_LENGTH = 500;
  private static readonly MIN_SELECTION_LENGTH = 1;

  static getSelectionInfo(): SelectionInfo | null {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      return null;
    }

    const text = selection.toString().trim();
    if (text.length < this.MIN_SELECTION_LENGTH) {
      return null;
    }

    const range = selection.getRangeAt(0);
    const container = this.findContextContainer(range);
    const context = this.extractContext(container, text);
    const metadata = this.extractMetadata(range, container);

    return {
      text,
      context,
      metadata
    };
  }

  static getSelectionWithLink(): SelectionWithLink | null {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      return null;
    }

    const text = selection.toString().trim();
    if (text.length < this.MIN_SELECTION_LENGTH) {
      return null;
    }

    const range = selection.getRangeAt(0);
    
    // Check if selection contains a single link
    const linkInfo = this.extractLinkFromSelection(range, text);
    if (linkInfo) {
      return {
        type: 'link',
        data: linkInfo
      };
    }

    const container = this.findContextContainer(range);
    const context = this.extractContext(container, text);
    const metadata = this.extractMetadata(range, container);

    return {
      type: 'text',
      data: {
        text,
        context,
        metadata
      }
    };
  }

  private static extractLinkFromSelection(range: Range, text: string): LinkInfo | null {
    // Check if the selection is within a single anchor element
    let node: Node | null = range.commonAncestorContainer;
    
    if (node.nodeType === Node.TEXT_NODE) {
      node = node.parentElement;
    }

    // Traverse up to find if we're inside an anchor tag
    let currentElement: Element | null = node instanceof Element ? node : node?.parentElement || null;
    
    while (currentElement) {
      if (currentElement.tagName.toUpperCase() === 'A') {
        const anchor = currentElement as HTMLAnchorElement;
        const linkText = anchor.textContent?.trim() || '';
        
        // Check if the selected text matches the link text (or is a significant portion)
        if (text === linkText || linkText.includes(text) || text.includes(linkText)) {
          const container = this.findLinkContext(anchor);
          const context = this.extractContext(container, linkText);
          
          return {
            href: anchor.href,
            text: linkText,
            context
          };
        }
        
        // Selection is within a link but doesn't match exactly
        // Still treat it as a link if selection is mostly the link
        const container = this.findLinkContext(anchor);
        const context = this.extractContext(container, text);
        
        return {
          href: anchor.href,
          text: text,
          context
        };
      }
      currentElement = currentElement.parentElement;
    }

    // Check if selection contains anchor elements
    const tempDiv = document.createElement('div');
    tempDiv.appendChild(range.cloneContents());
    const anchors = tempDiv.querySelectorAll('a');
    
    // If there's exactly one anchor and the text matches, treat as link
    if (anchors.length === 1) {
      const anchor = anchors[0];
      const linkText = anchor.textContent?.trim() || '';
      
      if (text === linkText || linkText.includes(text)) {
        const container = document.body; // Fallback context
        const context = this.extractContext(container, linkText);
        
        return {
          href: anchor.href,
          text: linkText,
          context
        };
      }
    }

    return null;
  }

  static getImageInfo(src: string): ImageInfo | null {
    const images = document.querySelectorAll(`img[src="${src}"]`);
    if (images.length === 0) {
      return null;
    }

    const img = images[0] as HTMLImageElement;
    const container = this.findImageContext(img);
    const context = this.extractContext(container, img.alt || '');

    return {
      src: img.src,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      alt: img.alt || '',
      context
    };
  }

  static getLinkInfo(href: string): LinkInfo | null {
    const links = document.querySelectorAll(`a[href="${href}"]`);
    if (links.length === 0) {
      return null;
    }

    const link = links[0] as HTMLAnchorElement;
    const container = this.findLinkContext(link);
    const context = this.extractContext(container, link.textContent || '');

    return {
      href: link.href,
      text: link.textContent?.trim() || '',
      context
    };
  }

  private static findContextContainer(range: Range): Element {
    let element: Node | null = range.commonAncestorContainer;
    
    if (element.nodeType === Node.TEXT_NODE) {
      element = element.parentElement;
    }

    const contextElements = ['P', 'DIV', 'ARTICLE', 'SECTION', 'LI', 'TD', 'BLOCKQUOTE', 'PRE'];
    
    while (element && element instanceof Element) {
      const tagName = element.tagName.toUpperCase();
      if (contextElements.includes(tagName)) {
        return element;
      }
      element = element.parentElement;
    }

    return document.body;
  }

  private static findImageContext(img: HTMLImageElement): Element {
    let element: Element | null = img;
    const contextElements = ['FIGURE', 'DIV', 'P', 'ARTICLE', 'SECTION', 'LI', 'TD'];
    
    while (element) {
      const tagName = element.tagName?.toUpperCase();
      if (tagName && contextElements.includes(tagName)) {
        const siblings = element.querySelectorAll('img');
        if (siblings.length <= 3) {
          return element;
        }
      }
      element = element.parentElement;
    }

    return img.parentElement || document.body;
  }

  private static findLinkContext(link: HTMLAnchorElement): Element {
    let element: Element | null = link;
    const contextElements = ['P', 'DIV', 'ARTICLE', 'SECTION', 'LI', 'TD', 'NAV'];
    
    while (element) {
      const tagName = element.tagName?.toUpperCase();
      if (tagName && contextElements.includes(tagName)) {
        return element;
      }
      element = element.parentElement;
    }

    return link.parentElement || document.body;
  }

  private static extractContext(container: Element, selectedText: string): string {
    const text = container.textContent || '';
    const cleanText = text.replace(/\s+/g, ' ').trim();
    
    if (cleanText.length <= this.MAX_CONTEXT_LENGTH) {
      return cleanText;
    }

    const selectionIndex = cleanText.indexOf(selectedText);
    if (selectionIndex === -1) {
      return cleanText.substring(0, this.MAX_CONTEXT_LENGTH) + '...';
    }

    const contextRadius = Math.floor((this.MAX_CONTEXT_LENGTH - selectedText.length) / 2);
    const start = Math.max(0, selectionIndex - contextRadius);
    const end = Math.min(cleanText.length, selectionIndex + selectedText.length + contextRadius);

    let context = cleanText.substring(start, end);
    
    if (start > 0) {
      context = '...' + context;
    }
    if (end < cleanText.length) {
      context = context + '...';
    }

    return context;
  }

  private static extractMetadata(range: Range, container: Element): SelectionInfo['metadata'] {
    const selectionStart = range.startOffset;
    const selectionEnd = range.endOffset;
    const elementTag = container.tagName.toLowerCase();
    const elementClass = container.className || '';
    const surroundingText = this.getSurroundingText(range);

    return {
      selectionStart,
      selectionEnd,
      elementTag,
      elementClass,
      surroundingText
    };
  }

  private static getSurroundingText(range: Range): string {
    const container = range.commonAncestorContainer;
    const text = container.textContent || '';
    const start = Math.max(0, range.startOffset - 50);
    const end = Math.min(text.length, range.endOffset + 50);
    
    return text.substring(start, end).replace(/\s+/g, ' ').trim();
  }
}

chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
  if (request.action === 'getSelectionInfo') {
    const info = ContentExtractor.getSelectionInfo();
    sendResponse({ success: !!info, data: info });
    return true;
  }

  if (request.action === 'getSelectionWithLink') {
    const info = ContentExtractor.getSelectionWithLink();
    sendResponse({ success: !!info, data: info });
    return true;
  }

  if (request.action === 'getImageInfo') {
    const info = ContentExtractor.getImageInfo(request.src);
    sendResponse({ success: !!info, data: info });
    return true;
  }

  if (request.action === 'getLinkInfo') {
    const info = ContentExtractor.getLinkInfo(request.href);
    sendResponse({ success: !!info, data: info });
    return true;
  }

  return false;
});

export { ContentExtractor };
