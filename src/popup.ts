import { CaptureItem } from './types';
import { getAllItems, getItemsByType, searchItems, deleteItem, clearAllItems, exportToJson } from './storage';

let currentItems: CaptureItem[] = [];
let currentFilter = 'all';
let currentSearch = '';

const itemList = document.getElementById('itemList') as HTMLDivElement;
const emptyState = document.getElementById('emptyState') as HTMLDivElement;
const searchInput = document.getElementById('searchInput') as HTMLInputElement;
const typeFilter = document.getElementById('typeFilter') as HTMLSelectElement;
const exportBtn = document.getElementById('exportBtn') as HTMLButtonElement;
const clearBtn = document.getElementById('clearBtn') as HTMLButtonElement;

function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (days === 0) {
    const hours = Math.floor(diff / (1000 * 60 * 60));
    if (hours === 0) {
      const minutes = Math.floor(diff / (1000 * 60));
      if (minutes === 0) {
        return '刚刚';
      }
      return `${minutes}分钟前`;
    }
    return `${hours}小时前`;
  } else if (days === 1) {
    return '昨天';
  } else if (days < 7) {
    return `${days}天前`;
  } else {
    return date.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  }
}

function truncateText(text: string, maxLength: number = 150): string {
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '...';
}

function getTypeLabel(type: string): string {
  switch (type) {
    case 'text':
      return '文本';
    case 'image':
      return '图片';
    case 'link':
      return '链接';
    default:
      return type;
  }
}

function renderItems(items: CaptureItem[]): void {
  if (items.length === 0) {
    itemList.style.display = 'none';
    emptyState.style.display = 'block';
    return;
  }

  itemList.style.display = 'block';
  emptyState.style.display = 'none';

  itemList.innerHTML = items
    .map(
      (item) => `
    <div class="item" data-id="${item.id}">
      <div class="item-header">
        <span class="item-type type-${item.type}">${getTypeLabel(item.type)}</span>
        <span class="item-time">${formatDate(item.timestamp)}</span>
      </div>
      ${
        item.type === 'image'
          ? `<img src="${(item as any).imageUrl}" alt="${(item as any).alt || ''}" class="image-preview" onerror="this.style.display='none'">`
          : ''
      }
      <div class="item-content truncated">${escapeHtml(item.content)}</div>
      ${
        item.context.parentText
          ? `<div class="item-context">
              <div class="item-context-title">上下文</div>
              ${escapeHtml(truncateText(item.context.parentText, 100))}
            </div>`
          : ''
      }
      <div class="item-source">
        <span>来源:</span>
        <a href="${item.url}" target="_blank" title="${item.title}">${truncateText(item.title, 30)}</a>
      </div>
      <div class="item-actions">
        <button class="btn btn-small btn-secondary view-btn" data-id="${item.id}">查看详情</button>
        <button class="btn btn-small btn-delete delete-btn" data-id="${item.id}">删除</button>
      </div>
    </div>
  `
    )
    .join('');

  attachItemEventListeners();
}

function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function showItemDetail(item: CaptureItem): void {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay';

  let detailContent = `
    <div class="modal">
      <div class="modal-title">${getTypeLabel(item.type)} - ${item.title}</div>
      <div class="modal-content">
        <p><strong>URL:</strong> <a href="${item.url}" target="_blank">${item.url}</a></p>
        <p><strong>保存时间:</strong> ${new Date(item.timestamp).toLocaleString('zh-CN')}</p>
        <p><strong>内容:</strong></p>
        <p>${escapeHtml(item.content)}</p>
  `;

  if (item.type === 'image') {
    const imgItem = item as any;
    detailContent += `
      <p><strong>图片URL:</strong> <a href="${imgItem.imageUrl}" target="_blank">${imgItem.imageUrl}</a></p>
      <p><strong>Alt文本:</strong> ${imgItem.alt || '无'}</p>
    `;
  }

  if (item.type === 'link') {
    const linkItem = item as any;
    detailContent += `
      <p><strong>链接URL:</strong> <a href="${linkItem.linkUrl}" target="_blank">${linkItem.linkUrl}</a></p>
      <p><strong>链接文本:</strong> ${linkItem.linkText || '无'}</p>
    `;
  }

  if (item.context.parentText) {
    detailContent += `
      <p><strong>上下文:</strong></p>
      <p>${escapeHtml(item.context.parentText)}</p>
    `;
  }

  if (item.context.xpath) {
    detailContent += `<p><strong>XPath:</strong> ${item.context.xpath}</p>`;
  }

  detailContent += `
      </div>
      <div class="modal-actions">
        <button class="btn btn-secondary close-modal">关闭</button>
      </div>
    </div>
  `;

  modal.innerHTML = detailContent;
  document.body.appendChild(modal);

  modal.addEventListener('click', (e) => {
    if (e.target === modal || (e.target as HTMLElement).classList.contains('close-modal')) {
      modal.remove();
    }
  });
}

function attachItemEventListeners(): void {
  document.querySelectorAll('.delete-btn').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      const id = (e.target as HTMLElement).dataset.id;
      if (id && confirm('确定要删除这条记录吗？')) {
        await deleteItem(id);
        await loadItems();
      }
    });
  });

  document.querySelectorAll('.view-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const id = (e.target as HTMLElement).dataset.id;
      const item = currentItems.find((i) => i.id === id);
      if (item) {
        showItemDetail(item);
      }
    });
  });
}

async function loadItems(): Promise<void> {
  try {
    let items: CaptureItem[];

    if (currentSearch) {
      items = await searchItems(currentSearch);
    } else {
      items = await getItemsByType(currentFilter);
    }

    currentItems = items;
    renderItems(items);
  } catch (error) {
    console.error('加载失败:', error);
    itemList.innerHTML = '<div class="loading">加载失败</div>';
  }
}

let searchTimeout: number | null = null;

searchInput.addEventListener('input', () => {
  if (searchTimeout) {
    clearTimeout(searchTimeout);
  }
  searchTimeout = window.setTimeout(() => {
    currentSearch = searchInput.value.trim();
    loadItems();
  }, 300);
});

typeFilter.addEventListener('change', () => {
  currentFilter = typeFilter.value;
  loadItems();
});

exportBtn.addEventListener('click', async () => {
  try {
    const json = await exportToJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quick-capture-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error('导出失败:', error);
    alert('导出失败');
  }
});

clearBtn.addEventListener('click', async () => {
  if (confirm('确定要清空所有记录吗？此操作不可恢复。')) {
    await clearAllItems();
    await loadItems();
  }
});

loadItems();
