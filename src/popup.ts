import { storage } from './storage.js';
import { NoteItem, NoteType, FilterOptions } from './types.js';

class PopupController {
  private currentFilter: NoteType | 'all' = 'all';
  private searchQuery = '';
  private notes: NoteItem[] = [];

  constructor() {
    this.init();
  }

  private async init(): Promise<void> {
    this.setupEventListeners();
    await this.loadNotes();
    await this.updateStats();
  }

  private setupEventListeners(): void {
    const filterBtns = document.querySelectorAll('.filter-btn');
    filterBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const target = e.target as HTMLElement;
        const filter = target.dataset.filter as NoteType | 'all';
        this.handleFilterChange(filter);
      });
    });

    const searchInput = document.getElementById('search-input') as HTMLInputElement;
    searchInput?.addEventListener('input', (e) => {
      const target = e.target as HTMLInputElement;
      this.handleSearch(target.value);
    });

    const searchBtn = document.getElementById('search-btn');
    searchBtn?.addEventListener('click', () => {
      const searchInput = document.getElementById('search-input') as HTMLInputElement;
      this.handleSearch(searchInput.value);
    });

    const exportBtn = document.getElementById('export-btn');
    exportBtn?.addEventListener('click', () => this.handleExport());

    const clearBtn = document.getElementById('clear-btn');
    clearBtn?.addEventListener('click', () => this.handleClear());
  }

  private async loadNotes(): Promise<void> {
    try {
      const options: FilterOptions = {
        type: this.currentFilter,
        searchQuery: this.searchQuery || undefined
      };

      this.notes = await storage.getNotes(options);
      this.renderNotes();
    } catch (error) {
      console.error('Failed to load notes:', error);
      this.showError('加载失败，请重试');
    }
  }

  private renderNotes(): void {
    const container = document.getElementById('notes-list');
    if (!container) return;

    if (this.notes.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <p>暂无保存的内容</p>
          <p class="hint">选中文本、图片或链接，右键点击"保存到速记"</p>
        </div>
      `;
      return;
    }

    container.innerHTML = this.notes.map(note => this.createNoteHTML(note)).join('');

    this.notes.forEach(note => {
      const deleteBtn = document.getElementById(`delete-${note.id}`);
      deleteBtn?.addEventListener('click', () => this.handleDelete(note.id));

      const copyBtn = document.getElementById(`copy-${note.id}`);
      copyBtn?.addEventListener('click', () => this.handleCopy(note));
    });
  }

  private createNoteHTML(note: NoteItem): string {
    const typeLabels: Record<NoteType, string> = {
      [NoteType.TEXT]: '文本',
      [NoteType.LINK]: '链接',
      [NoteType.IMAGE]: '图片'
    };

    const formattedTime = this.formatTime(note.timestamp);
    const content = this.formatContent(note);
    const context = note.context ? this.escapeHtml(note.context) : '';

    return `
      <div class="note-item" data-id="${note.id}">
        <div class="note-header">
          <span class="note-type ${note.type}">${typeLabels[note.type]}</span>
          <span class="note-time">${formattedTime}</span>
        </div>
        <div class="note-content">${content}</div>
        ${context ? `<div class="note-context">${context}</div>` : ''}
        <div class="note-source">
          <span>来源:</span>
          <a href="${note.pageUrl}" target="_blank" title="${this.escapeHtml(note.pageTitle)}">
            ${this.escapeHtml(note.pageTitle || note.pageUrl)}
          </a>
        </div>
        <div class="note-actions">
          <button id="copy-${note.id}">复制</button>
          <button id="delete-${note.id}" class="delete-btn">删除</button>
        </div>
      </div>
    `;
  }

  private formatContent(note: NoteItem): string {
    switch (note.type) {
      case NoteType.IMAGE:
        return `<img src="${note.content}" alt="保存的图片" loading="lazy" onerror="this.style.display='none'; this.nextElementSibling.style.display='block';" />
                <div style="display:none; color:#999; font-size:12px;">图片加载失败</div>`;
      case NoteType.LINK:
        return `<a href="${note.content}" target="_blank" style="color:#667eea; word-break:break-all;">${this.escapeHtml(note.content)}</a>`;
      case NoteType.TEXT:
      default:
        return this.escapeHtml(note.content);
    }
  }

  private formatTime(timestamp: number): string {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();

    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return '刚刚';
    if (minutes < 60) return `${minutes}分钟前`;
    if (hours < 24) return `${hours}小时前`;
    if (days < 7) return `${days}天前`;

    return date.toLocaleDateString('zh-CN', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  private escapeHtml(text: string): string {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  private async handleFilterChange(filter: NoteType | 'all'): Promise<void> {
    this.currentFilter = filter;

    const filterBtns = document.querySelectorAll('.filter-btn');
    filterBtns.forEach(btn => {
      const htmlBtn = btn as HTMLElement;
      htmlBtn.classList.remove('active');
      if (htmlBtn.dataset.filter === filter) {
        htmlBtn.classList.add('active');
      }
    });

    await this.loadNotes();
  }

  private async handleSearch(query: string): Promise<void> {
    this.searchQuery = query.trim();
    await this.loadNotes();
  }

  private async handleDelete(id: string): Promise<void> {
    if (!confirm('确定要删除这条记录吗？')) {
      return;
    }

    try {
      const success = await storage.deleteNote(id);
      if (success) {
        await this.loadNotes();
        await this.updateStats();
      }
    } catch (error) {
      console.error('Failed to delete note:', error);
      this.showError('删除失败，请重试');
    }
  }

  private async handleCopy(note: NoteItem): Promise<void> {
    try {
      let textToCopy = '';
      
      switch (note.type) {
        case NoteType.TEXT:
          textToCopy = note.content;
          break;
        case NoteType.LINK:
          textToCopy = `${note.metadata.linkText || note.content}\n${note.content}`;
          break;
        case NoteType.IMAGE:
          textToCopy = note.content;
          break;
      }

      await navigator.clipboard.writeText(textToCopy);
      
      const copyBtn = document.getElementById(`copy-${note.id}`);
      if (copyBtn) {
        const originalText = copyBtn.textContent;
        copyBtn.textContent = '已复制!';
        setTimeout(() => {
          copyBtn.textContent = originalText;
        }, 1500);
      }
    } catch (error) {
      console.error('Failed to copy:', error);
      this.showError('复制失败');
    }
  }

  private async handleExport(): Promise<void> {
    try {
      const json = await storage.exportToJSON();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      
      const a = document.createElement('a');
      a.href = url;
      a.download = `quick-notes-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to export:', error);
      this.showError('导出失败，请重试');
    }
  }

  private async handleClear(): Promise<void> {
    if (!confirm('确定要清空所有记录吗？此操作不可恢复。')) {
      return;
    }

    try {
      const success = await storage.clearAllNotes();
      if (success) {
        await this.loadNotes();
        await this.updateStats();
      }
    } catch (error) {
      console.error('Failed to clear notes:', error);
      this.showError('清空失败，请重试');
    }
  }

  private async updateStats(): Promise<void> {
    try {
      const stats = await storage.getStats();
      const totalCount = document.getElementById('total-count');
      if (totalCount) {
        totalCount.textContent = stats.total.toString();
      }
    } catch (error) {
      console.error('Failed to update stats:', error);
    }
  }

  private showError(message: string): void {
    const container = document.getElementById('notes-list');
    if (container) {
      container.innerHTML = `<div class="error">${message}</div>`;
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new PopupController();
});
