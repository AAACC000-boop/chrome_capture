import { SelectionInfo } from './types';
import { addItem } from './storage';

const MENU_ID_SAVE_TEXT = 'saveToQuickNote_text';
const MENU_ID_SAVE_IMAGE = 'saveToQuickNote_image';
const MENU_ID_SAVE_LINK = 'saveToQuickNote_link';

async function createContextMenuItems(): Promise<void> {
  await chrome.contextMenus.removeAll();

  chrome.contextMenus.create({
    id: MENU_ID_SAVE_TEXT,
    title: '保存到速记',
    contexts: ['selection'],
  });

  chrome.contextMenus.create({
    id: MENU_ID_SAVE_IMAGE,
    title: '保存图片到速记',
    contexts: ['image'],
  });

  chrome.contextMenus.create({
    id: MENU_ID_SAVE_LINK,
    title: '保存链接到速记',
    contexts: ['link'],
  });
}

chrome.runtime.onInstalled.addListener(() => {
  createContextMenuItems();
});

chrome.runtime.onStartup.addListener(() => {
  createContextMenuItems();
});

async function getTabInfo(tabId: number): Promise<{ title: string; url: string }> {
  const tab = await chrome.tabs.get(tabId);
  return {
    title: tab.title || '未知标题',
    url: tab.url || '',
  };
}

async function sendNotification(title: string, message: string): Promise<void> {
  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'icons/icon48.png',
    title,
    message,
  });
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab || !tab.id) return;

  let selectionInfo: SelectionInfo | null = null;
  const pageInfo = await getTabInfo(tab.id);

  try {
    if (info.menuItemId === MENU_ID_SAVE_TEXT) {
      const response = await chrome.tabs.sendMessage(tab.id, { action: 'getSelectionInfo' });
      selectionInfo = response?.selectionInfo;

      if (!selectionInfo && info.selectionText) {
        selectionInfo = {
          type: 'text',
          content: info.selectionText,
          context: {
            beforeText: '',
            afterText: '',
            parentTag: '',
            parentText: '',
          },
        };
      }
    } else if (info.menuItemId === MENU_ID_SAVE_IMAGE) {
      selectionInfo = {
        type: 'image',
        content: info.srcUrl || '',
        imageUrl: info.srcUrl,
        alt: '',
        context: {
          beforeText: '',
          afterText: '',
          parentTag: '',
          parentText: '',
        },
      };
    } else if (info.menuItemId === MENU_ID_SAVE_LINK) {
      selectionInfo = {
        type: 'link',
        content: info.linkUrl || '',
        linkUrl: info.linkUrl,
        linkText: info.selectionText || '',
        context: {
          beforeText: '',
          afterText: '',
          parentTag: '',
          parentText: '',
        },
      };
    }

    if (!selectionInfo) {
      await sendNotification('速记', '无法获取选择内容');
      return;
    }

    const result = await addItem(selectionInfo, pageInfo.title, pageInfo.url);

    if (result.success) {
      await sendNotification('速记', result.message);
    } else {
      await sendNotification('速记', result.message);
    }
  } catch (error) {
    console.error('保存失败:', error);
    await sendNotification('速记', '保存失败，请重试');
  }
});

export {};
