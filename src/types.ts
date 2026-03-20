export enum NoteType {
  TEXT = 'text',
  LINK = 'link',
  IMAGE = 'image'
}

export interface NoteItem {
  id: string;
  type: NoteType;
  content: string;
  context: string;
  pageTitle: string;
  pageUrl: string;
  timestamp: number;
  metadata: {
    selectionStart?: number;
    selectionEnd?: number;
    elementTag?: string;
    elementClass?: string;
    imageWidth?: number;
    imageHeight?: number;
    linkText?: string;
  };
}

export interface StorageData {
  notes: NoteItem[];
  lastSync?: number;
}

export interface FilterOptions {
  type?: NoteType | 'all';
  searchQuery?: string;
  startDate?: number;
  endDate?: number;
}

export interface SelectionInfo {
  text: string;
  context: string;
  metadata: {
    selectionStart: number;
    selectionEnd: number;
    elementTag: string;
    elementClass: string;
    surroundingText: string;
  };
}

export interface ImageInfo {
  src: string;
  width: number;
  height: number;
  alt: string;
  context: string;
}

export interface LinkInfo {
  href: string;
  text: string;
  context: string;
}
