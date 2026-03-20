import {
  CaptureItem,
  CaptureContext,
  SelectionInfo,
  StorageData,
  TextCaptureItem,
  ImageCaptureItem,
  LinkCaptureItem,
  STORAGE_KEY,
  generateId,
  isDuplicateItem,
  isValidContent,
} from './types';

const MAX_ITEMS = 500;

export async function getStorageData(): Promise<StorageData> {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  if (result[STORAGE_KEY]) {
    return result[STORAGE_KEY] as StorageData;
  }
  return { items: [], lastUpdated: Date.now() };
}

export async function saveStorageData(data: StorageData): Promise<void> {
  data.lastUpdated = Date.now();
  await chrome.storage.local.set({ [STORAGE_KEY]: data });
}

export async function addItem(
  selectionInfo: SelectionInfo,
  pageTitle: string,
  pageUrl: string
): Promise<{ success: boolean; message: string; item?: CaptureItem }> {
  if (!isValidContent(selectionInfo.content)) {
    return { success: false, message: '无效的选择内容' };
  }

  const data = await getStorageData();
  const baseItem = {
    id: generateId(),
    title: pageTitle,
    url: pageUrl,
    timestamp: Date.now(),
    content: selectionInfo.content,
    context: selectionInfo.context,
  };

  let newItem: CaptureItem;

  switch (selectionInfo.type) {
    case 'text':
      newItem = {
        ...baseItem,
        type: 'text',
      } as TextCaptureItem;
      break;
    case 'image':
      newItem = {
        ...baseItem,
        type: 'image',
        imageUrl: selectionInfo.imageUrl || '',
        alt: selectionInfo.alt || '',
        width: selectionInfo.width,
        height: selectionInfo.height,
      } as ImageCaptureItem;
      break;
    case 'link':
      newItem = {
        ...baseItem,
        type: 'link',
        linkUrl: selectionInfo.linkUrl || '',
        linkText: selectionInfo.linkText || '',
      } as LinkCaptureItem;
      break;
    default:
      return { success: false, message: '未知的类型' };
  }

  if (isDuplicateItem(data.items, newItem)) {
    return { success: false, message: '内容已保存，请勿重复添加' };
  }

  data.items.unshift(newItem);

  if (data.items.length > MAX_ITEMS) {
    data.items = data.items.slice(0, MAX_ITEMS);
  }

  await saveStorageData(data);
  return { success: true, message: '保存成功', item: newItem };
}

export async function getAllItems(): Promise<CaptureItem[]> {
  const data = await getStorageData();
  return data.items;
}

export async function getItemsByType(type: string): Promise<CaptureItem[]> {
  const data = await getStorageData();
  if (type === 'all') {
    return data.items;
  }
  return data.items.filter(item => item.type === type);
}

export async function searchItems(query: string): Promise<CaptureItem[]> {
  const data = await getStorageData();
  const lowerQuery = query.toLowerCase();
  return data.items.filter(item => {
    return (
      item.content.toLowerCase().includes(lowerQuery) ||
      item.title.toLowerCase().includes(lowerQuery) ||
      item.url.toLowerCase().includes(lowerQuery) ||
      (item.context.parentText && item.context.parentText.toLowerCase().includes(lowerQuery))
    );
  });
}

export async function deleteItem(id: string): Promise<boolean> {
  const data = await getStorageData();
  const index = data.items.findIndex(item => item.id === id);
  if (index === -1) {
    return false;
  }
  data.items.splice(index, 1);
  await saveStorageData(data);
  return true;
}

export async function clearAllItems(): Promise<void> {
  await saveStorageData({ items: [], lastUpdated: Date.now() });
}

export async function exportToJson(): Promise<string> {
  const data = await getStorageData();
  return JSON.stringify(data.items, null, 2);
}
