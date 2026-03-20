export enum ContentType {
  TEXT = 'text',
  LINK = 'link',
  IMAGE = 'image'
}

export interface CaptureItem {
  id: string;
  type: ContentType;
  title: string;
  url: string;
  content: string;
  context: string;
  timestamp: number;
}

export interface SelectionInfo {
  type: ContentType;
  content: string;
  context: string;
}
