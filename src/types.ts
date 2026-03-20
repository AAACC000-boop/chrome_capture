export type CaptureType = 'text' | 'image' | 'link';

export interface BaseCaptureItem {
  id: string;
  type: CaptureType;
  title: string;
  url: string;
  timestamp: number;
  content: string;
  context: CaptureContext;
}

export interface CaptureContext {
  beforeText: string;
  afterText: string;
  parentTag: string;
  parentText: string;
  xpath?: string;
}

export interface TextCaptureItem extends BaseCaptureItem {
  type: 'text';
  content: string;
}

export interface ImageCaptureItem extends BaseCaptureItem {
  type: 'image';
  content: string;
  imageUrl: string;
  alt: string;
  width?: number;
  height?: number;
}

export interface LinkCaptureItem extends BaseCaptureItem {
  type: 'link';
  content: string;
  linkUrl: string;
  linkText: string;
}

export type CaptureItem = TextCaptureItem | ImageCaptureItem | LinkCaptureItem;

export interface CaptureRequest {
  type: CaptureType;
  selectionInfo: SelectionInfo;
}

export interface SelectionInfo {
  type: CaptureType;
  content: string;
  imageUrl?: string;
  linkUrl?: string;
  linkText?: string;
  alt?: string;
  width?: number;
  height?: number;
  context: CaptureContext;
}

export interface StorageData {
  items: CaptureItem[];
  lastUpdated: number;
}

export const STORAGE_KEY = 'quickCaptureData';

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
}

export function isValidCaptureItem(item: unknown): item is CaptureItem {
  if (!item || typeof item !== 'object') return false;
  const obj = item as Record<string, unknown>;
  return (
    typeof obj.id === 'string' &&
    typeof obj.type === 'string' &&
    ['text', 'image', 'link'].includes(obj.type as string) &&
    typeof obj.title === 'string' &&
    typeof obj.url === 'string' &&
    typeof obj.timestamp === 'number' &&
    typeof obj.content === 'string' &&
    obj.context !== undefined
  );
}

export function isDuplicateItem(items: CaptureItem[], newItem: Omit<CaptureItem, 'id' | 'timestamp'>): boolean {
  const threshold = 5000;
  return items.some(item => {
    if (item.type !== newItem.type) return false;
    if (item.url !== newItem.url) return false;
    if (item.content !== newItem.content) return false;
    if (Math.abs(item.timestamp - Date.now()) < threshold) return true;
    return false;
  });
}

export function isValidContent(content: string): boolean {
  if (!content || content.trim().length === 0) return false;
  if (content.trim().length < 2) return false;
  return true;
}
