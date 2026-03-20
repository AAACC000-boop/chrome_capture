import { storage } from './storage.js';
import { NoteType } from './types.js';

const CONTEXT_MENU_ID = 'quick-note-save';

class BackgroundService {
  constructor() {
    this.init();
  }

  private init(): void {
    this.createContextMenu();
    this.setupEventListeners();
  }

  private createContextMenu(): void {
    chrome.contextMenus.create({
      id: CONTEXT_MENU_ID,
      title: '保存到速记',
      contexts: ['selection', 'image', 'link']
    });
  }

  private setupEventListeners(): void {
    chrome.contextMenus.onClicked.addListener(this.handleContextMenuClick.bind(this));
    
    chrome.runtime.onInstalled.addListener(() => {
      console.log('速记助手已安装');
    });
  }

  private async handleContextMenuClick(
    info: chrome.contextMenus.OnClickData,
    tab?: chrome.tabs.Tab
  ): Promise<void> {
    if (!tab || !tab.id) {
      console.error('No active tab found');
      return;
    }

    try {
      if (info.menuItemId === CONTEXT_MENU_ID) {
        if (info.selectionText) {
          await this.saveTextSelection(info, tab);
        } else if (info.srcUrl && info.mediaType === 'image') {
          await this.saveImage(info, tab);
        } else if (info.linkUrl) {
          await this.saveLink(info, tab);
        }
      }
    } catch (error) {
      console.error('Failed to handle context menu click:', error);
    }
  }

  private async saveTextSelection(
    info: chrome.contextMenus.OnClickData,
    tab: chrome.tabs.Tab
  ): Promise<void> {
    try {
      const response = await chrome.tabs.sendMessage(tab.id!, {
        action: 'getSelectionWithLink'
      });

      if (!response?.success || !response.data) {
        console.log('No selection info available, using fallback');
        await this.saveTextWithFallback(info, tab);
        return;
      }

      const result = response.data;
      
      // Check if the selection is actually a link
      if (result.type === 'link') {
        const linkInfo = result.data;
        const saved = await storage.saveNote({
          type: NoteType.LINK,
          content: linkInfo.href,
          context: linkInfo.context || linkInfo.text || linkInfo.href,
          pageTitle: tab.title || '',
          pageUrl: tab.url || '',
          metadata: {
            linkText: linkInfo.text
          }
        });

        if (saved) {
          this.showNotification('链接已保存到速记');
        }
        return;
      }

      // Regular text selection
      const selectionInfo = result.data;
      const saved = await storage.saveNote({
        type: NoteType.TEXT,
        content: selectionInfo.text,
        context: selectionInfo.context,
        pageTitle: tab.title || '',
        pageUrl: tab.url || '',
        metadata: {
          selectionStart: selectionInfo.metadata.selectionStart,
          selectionEnd: selectionInfo.metadata.selectionEnd,
          elementTag: selectionInfo.metadata.elementTag,
          elementClass: selectionInfo.metadata.elementClass
        }
      });

      if (saved) {
        this.showNotification('文本已保存到速记');
      }
    } catch (error) {
      console.error('Failed to save text selection:', error);
      await this.saveTextWithFallback(info, tab);
    }
  }

  private async saveTextWithFallback(
    info: chrome.contextMenus.OnClickData,
    tab: chrome.tabs.Tab
  ): Promise<void> {
    const text = info.selectionText?.trim() || '';
    if (text.length === 0) {
      return;
    }

    const saved = await storage.saveNote({
      type: NoteType.TEXT,
      content: text,
      context: text.substring(0, 200),
      pageTitle: tab.title || '',
      pageUrl: tab.url || '',
      metadata: {}
    });

    if (saved) {
      this.showNotification('文本已保存到速记');
    }
  }

  private async saveImage(
    info: chrome.contextMenus.OnClickData,
    tab: chrome.tabs.Tab
  ): Promise<void> {
    try {
      const response = await chrome.tabs.sendMessage(tab.id!, {
        action: 'getImageInfo',
        src: info.srcUrl
      });

      let imageInfo;
      if (response?.success && response.data) {
        imageInfo = response.data;
      } else {
        imageInfo = {
          src: info.srcUrl || '',
          width: 0,
          height: 0,
          alt: '',
          context: ''
        };
      }

      const saved = await storage.saveNote({
        type: NoteType.IMAGE,
        content: imageInfo.src,
        context: imageInfo.context || `图片: ${imageInfo.alt || '无描述'}`,
        pageTitle: tab.title || '',
        pageUrl: tab.url || '',
        metadata: {
          imageWidth: imageInfo.width,
          imageHeight: imageInfo.height
        }
      });

      if (saved) {
        this.showNotification('图片已保存到速记');
      }
    } catch (error) {
      console.error('Failed to save image:', error);
      
      const saved = await storage.saveNote({
        type: NoteType.IMAGE,
        content: info.srcUrl || '',
        context: '图片保存',
        pageTitle: tab.title || '',
        pageUrl: tab.url || '',
        metadata: {}
      });

      if (saved) {
        this.showNotification('图片已保存到速记');
      }
    }
  }

  private async saveLink(
    info: chrome.contextMenus.OnClickData,
    tab: chrome.tabs.Tab
  ): Promise<void> {
    try {
      const response = await chrome.tabs.sendMessage(tab.id!, {
        action: 'getLinkInfo',
        href: info.linkUrl
      });

      let linkInfo;
      if (response?.success && response.data) {
        linkInfo = response.data;
      } else {
        linkInfo = {
          href: info.linkUrl || '',
          text: '',
          context: ''
        };
      }

      const saved = await storage.saveNote({
        type: NoteType.LINK,
        content: linkInfo.href,
        context: linkInfo.context || linkInfo.text || linkInfo.href,
        pageTitle: tab.title || '',
        pageUrl: tab.url || '',
        metadata: {
          linkText: linkInfo.text
        }
      });

      if (saved) {
        this.showNotification('链接已保存到速记');
      }
    } catch (error) {
      console.error('Failed to save link:', error);
      
      const saved = await storage.saveNote({
        type: NoteType.LINK,
        content: info.linkUrl || '',
        context: info.linkUrl || '',
        pageTitle: tab.title || '',
        pageUrl: tab.url || '',
        metadata: {}
      });

      if (saved) {
        this.showNotification('链接已保存到速记');
      }
    }
  }

  private showNotification(message: string): void {
    if (chrome.notifications) {
      chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icons/icon48.png',
        title: '速记助手',
        message: message
      });
    } else {
      console.log(message);
    }
  }
}

new BackgroundService();
