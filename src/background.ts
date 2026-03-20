import { ContentType, CaptureItem, SelectionInfo } from './types';

const MENU_ID = 'save-to-shorthand';

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: MENU_ID,
    title: '保存到速记',
    contexts: ['selection', 'link', 'image']
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== MENU_ID) return;

  try {
    const selectionInfo = await getSelectionInfo(info);
    const item: CaptureItem = {
      id: generateId(),
      type: selectionInfo.type,
      title: tab?.title || '',
      url: tab?.url || '',
      content: selectionInfo.content,
      context: selectionInfo.context,
      timestamp: Date.now()
    };

    await saveItem(item);
    showNotification('保存成功！');
  } catch (error) {
    console.error('保存失败:', error);
    showNotification('保存失败，请重试');
  }
});

async function getSelectionInfo(info: chrome.contextMenus.OnClickData): Promise<SelectionInfo> {
  if (info.mediaType === 'image' && info.srcUrl) {
    return {
      type: ContentType.IMAGE,
      content: info.srcUrl,
      context: info.linkUrl || ''
    };
  }

  if (info.linkUrl) {
    return {
      type: ContentType.LINK,
      content: info.linkUrl,
      context: info.selectionText || ''
    };
  }

  if (info.selectionText) {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    let context = '';
    
    if (tab.id) {
      try {
        const results = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: getSurroundingContext
        });
        context = results[0].result as string || '';
      } catch (e) {
        console.error('获取上下文失败:', e);
      }
    }

    return {
      type: ContentType.TEXT,
      content: info.selectionText,
      context
    };
  }

  throw new Error('无法识别的内容类型');
}

function getSurroundingContext(): string {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return '';

  const range = selection.getRangeAt(0);
  const container = range.commonAncestorContainer;
  const element = container.nodeType === Node.TEXT_NODE 
    ? container.parentElement
    : container as Element;
  const paragraph = element?.closest('p, div, article, section');
  
  return paragraph?.textContent?.trim() || '';
}

async function saveItem(item: CaptureItem): Promise<void> {
  const result = await chrome.storage.local.get('items');
  const items: CaptureItem[] = (result.items as CaptureItem[]) || [];

  const isDuplicate = items.some(existing => 
    existing.type === item.type && 
    existing.content === item.content && 
    existing.url === item.url
  );

  if (isDuplicate) {
    throw new Error('内容已存在');
  }

  items.unshift(item);
  await chrome.storage.local.set({ items });
}

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

function showNotification(message: string): void {
  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'icons/icon48.svg',
    title: '速记',
    message
  });
}
