import { NoteItem, StorageData, FilterOptions, NoteType } from './types.js';

const STORAGE_KEY = 'quick_notes_data';
const MAX_NOTES = 1000;
const DUPLICATE_CHECK_INTERVAL = 60000;

export class NoteStorage {
  private static instance: NoteStorage;
  private recentHashes: Set<string> = new Set();

  static getInstance(): NoteStorage {
    if (!NoteStorage.instance) {
      NoteStorage.instance = new NoteStorage();
    }
    return NoteStorage.instance;
  }

  private generateHash(note: Omit<NoteItem, 'id' | 'timestamp'>): string {
    const content = `${note.type}:${note.content}:${note.pageUrl}`;
    let hash = 0;
    for (let i = 0; i < content.length; i++) {
      const char = content.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return hash.toString();
  }

  async saveNote(note: Omit<NoteItem, 'id' | 'timestamp'>): Promise<boolean> {
    try {
      const hash = this.generateHash(note);
      
      if (this.recentHashes.has(hash)) {
        console.log('Duplicate note detected, skipping...');
        return false;
      }

      const data = await this.getAllData();
      const newNote: NoteItem = {
        ...note,
        id: this.generateId(),
        timestamp: Date.now()
      };

      data.notes.unshift(newNote);

      if (data.notes.length > MAX_NOTES) {
        data.notes = data.notes.slice(0, MAX_NOTES);
      }

      await chrome.storage.local.set({ [STORAGE_KEY]: data });

      this.recentHashes.add(hash);
      setTimeout(() => this.recentHashes.delete(hash), DUPLICATE_CHECK_INTERVAL);

      return true;
    } catch (error) {
      console.error('Failed to save note:', error);
      return false;
    }
  }

  async getNotes(options: FilterOptions = {}): Promise<NoteItem[]> {
    const data = await this.getAllData();
    let notes = data.notes;

    if (options.type && options.type !== 'all') {
      notes = notes.filter(note => note.type === options.type);
    }

    if (options.searchQuery) {
      const query = options.searchQuery.toLowerCase();
      notes = notes.filter(note =>
        note.content.toLowerCase().includes(query) ||
        note.context.toLowerCase().includes(query) ||
        note.pageTitle.toLowerCase().includes(query)
      );
    }

    if (options.startDate) {
      notes = notes.filter(note => note.timestamp >= options.startDate!);
    }

    if (options.endDate) {
      notes = notes.filter(note => note.timestamp <= options.endDate!);
    }

    return notes;
  }

  async deleteNote(id: string): Promise<boolean> {
    try {
      const data = await this.getAllData();
      data.notes = data.notes.filter(note => note.id !== id);
      await chrome.storage.local.set({ [STORAGE_KEY]: data });
      return true;
    } catch (error) {
      console.error('Failed to delete note:', error);
      return false;
    }
  }

  async clearAllNotes(): Promise<boolean> {
    try {
      await chrome.storage.local.set({ [STORAGE_KEY]: { notes: [] } });
      return true;
    } catch (error) {
      console.error('Failed to clear notes:', error);
      return false;
    }
  }

  async exportToJSON(): Promise<string> {
    const data = await this.getAllData();
    const exportData = {
      ...data,
      exportTime: Date.now(),
      version: '1.0.0'
    };
    return JSON.stringify(exportData, null, 2);
  }

  async getStats(): Promise<{ total: number; byType: Record<NoteType, number> }> {
    const data = await this.getAllData();
    const byType = {
      [NoteType.TEXT]: 0,
      [NoteType.LINK]: 0,
      [NoteType.IMAGE]: 0
    };

    data.notes.forEach(note => {
      byType[note.type]++;
    });

    return {
      total: data.notes.length,
      byType
    };
  }

  private async getAllData(): Promise<StorageData> {
    const result = await chrome.storage.local.get(STORAGE_KEY);
    return result[STORAGE_KEY] || { notes: [] };
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}

export const storage = NoteStorage.getInstance();
