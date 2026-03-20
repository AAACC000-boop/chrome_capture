import { ContentType, CaptureItem } from './types';

let allItems: CaptureItem[] = [];
let currentFilter: string = 'all';
let currentSearch: string = '';

document.addEventListener('DOMContentLoaded', () => {
  loadItems();
  setupEventListeners();
});

async function loadItems(): Promise<void> {
  const result = await chrome.storage.local.get('items');
  allItems = (result.items as CaptureItem[]) || [];
  renderItems();
}

function setupEventListeners(): void {
  const searchInput = document.getElementById('searchInput') as HTMLInputElement;
  const exportBtn = document.getElementById('exportBtn') as HTMLButtonElement;
  const filterBtns = document.querySelectorAll('.filter-btn');

  searchInput.addEventListener('input', (e) => {
    currentSearch = (e.target as HTMLInputElement).value.toLowerCase();
    renderItems();
  });

  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.getAttribute('data-filter') || 'all';
      renderItems();
    });
  });

  exportBtn.addEventListener('click', exportToJSON);
}

function renderItems(): void {
  const itemList = document.getElementById('itemList') as HTMLElement;
  const emptyState = document.getElementById('emptyState') as HTMLElement;
  const countEl = document.getElementById('count') as HTMLElement;
  const exportBtn = document.getElementById('exportBtn') as HTMLButtonElement;

  const filteredItems = getFilteredItems();

  countEl.textContent = `共 ${filteredItems.length} 条记录`;
  exportBtn.disabled = filteredItems.length === 0;

  if (filteredItems.length === 0) {
    emptyState.style.display = 'flex';
    itemList.style.display = 'none';
    return;
  }

  emptyState.style.display = 'none';
  itemList.style.display = 'flex';

  itemList.innerHTML = filteredItems.map(item => createItemHTML(item)).join('');

  itemList.querySelectorAll('.copy-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      copyItemContent(id);
    });
  });

  itemList.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      deleteItem(id);
    });
  });

  itemList.querySelectorAll('.open-link').forEach(btn => {
    btn.addEventListener('click', () => {
      const url = btn.getAttribute('data-url');
      if (url) {
        chrome.tabs.create({ url });
      }
    });
  });
}

function getFilteredItems(): CaptureItem[] {
  return allItems.filter(item => {
    const matchesFilter = currentFilter === 'all' || item.type === currentFilter;
    const matchesSearch = currentSearch === '' || 
      item.title.toLowerCase().includes(currentSearch) ||
      item.content.toLowerCase().includes(currentSearch) ||
      item.context.toLowerCase().includes(currentSearch);
    return matchesFilter && matchesSearch;
  });
}

function createItemHTML(item: CaptureItem): string {
  const typeLabels: Record<ContentType, string> = {
    [ContentType.TEXT]: '文本',
    [ContentType.LINK]: '链接',
    [ContentType.IMAGE]: '图片'
  };

  const date = new Date(item.timestamp);
  const timeStr = `${date.getMonth() + 1}/${date.getDate()} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;

  let contentHTML = '';
  if (item.type === ContentType.IMAGE) {
    contentHTML = `
      <div class="item-content image-content">
        <img src="${item.content}" alt="图片预览" onerror="this.style.display='none'">
        <span>${item.content}</span>
      </div>
    `;
  } else {
    contentHTML = `<div class="item-content">${escapeHTML(item.content)}</div>`;
  }

  const contextHTML = item.context ? 
    `<div class="item-context">上下文: ${escapeHTML(item.context)}</div>` : '';

  const openLinkBtn = item.type === ContentType.LINK || item.type === ContentType.IMAGE ?
    `<button class="open-link" data-url="${item.type === ContentType.IMAGE ? item.content : item.content}">打开链接</button>` : '';

  return `
    <div class="item">
      <div class="item-header">
        <span class="item-type ${item.type}">${typeLabels[item.type]}</span>
        <span class="item-time">${timeStr}</span>
      </div>
      <div class="item-title">${escapeHTML(item.title)}</div>
      ${contentHTML}
      ${contextHTML}
      <div class="item-actions">
        <button class="copy-btn" data-id="${item.id}">复制内容</button>
        ${openLinkBtn}
        <button class="delete-btn" data-id="${item.id}">删除</button>
      </div>
    </div>
  `;
}

function escapeHTML(str: string): string {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

async function copyItemContent(id: string | null): Promise<void> {
  const item = allItems.find(i => i.id === id);
  if (!item) return;

  try {
    await navigator.clipboard.writeText(item.content);
    showToast('已复制到剪贴板');
  } catch (e) {
    console.error('复制失败:', e);
    showToast('复制失败');
  }
}

async function deleteItem(id: string | null): Promise<void> {
  if (!confirm('确定要删除这条记录吗？')) return;

  allItems = allItems.filter(i => i.id !== id);
  await chrome.storage.local.set({ items: allItems });
  renderItems();
  showToast('已删除');
}

async function exportToJSON(): Promise<void> {
  const dataStr = JSON.stringify(allItems, null, 2);
  const blob = new Blob([dataStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  
  const a = document.createElement('a');
  a.href = url;
  a.download = `shorthand-export-${Date.now()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  
  showToast('导出成功');
}

function showToast(message: string): void {
  const toast = document.createElement('div');
  toast.style.cssText = `
    position: fixed;
    bottom: 80px;
    left: 50%;
    transform: translateX(-50%);
    background: rgba(0, 0, 0, 0.7);
    color: white;
    padding: 8px 16px;
    border-radius: 4px;
    font-size: 12px;
    z-index: 1000;
  `;
  toast.textContent = message;
  document.body.appendChild(toast);
  
  setTimeout(() => {
    toast.remove();
  }, 2000);
}
