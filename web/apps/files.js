import { openApp, onAppOpen } from '../core/wm.js';
import { onOsc777, sendCommand, isVmReady } from '../core/runtime.js';
import { b64ToUtf8, showToast } from '../core/utils.js';
import { triggerBackup } from '../services/storage.js';

const dirCache = {
  '/root': [
    { type: 'dir', name: 'Desktop' },
    { type: 'dir', name: 'Documents' },
    { type: 'dir', name: 'Downloads' },
    { type: 'dir', name: 'Images' },
    { type: 'dir', name: 'Music' },
    { type: 'dir', name: 'Projects' },
    { type: 'dir', name: 'Videos' },
  ],
  '/root/Documents': [{ type: 'file', name: 'welcome.txt' }],
};

let currentDir = '/root';

export function joinPath(dir, name) {
  return dir === '/' ? `/${name}` : `${dir}/${name}`;
}

export function parentPath(path) {
  if (path === '/') return '/';
  const parts = path.split('/').filter(Boolean);
  parts.pop();
  return parts.length ? '/' + parts.join('/') : '/';
}

export function renderFiles(dir) {
  const fileGrid = document.getElementById('file-grid');
  const pathLabel = document.getElementById('files-path');
  if (!fileGrid || !pathLabel) return;

  currentDir = dir || '/root';
  pathLabel.textContent = currentDir;

  document.querySelectorAll('#win-files .side-item').forEach((el) => {
    el.classList.toggle('active', el.dataset.dir === currentDir);
  });

  const entries = [...(dirCache[currentDir] || [])].sort((a, b) => {
    if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  fileGrid.innerHTML = '';

  if (entries.length === 0) {
    fileGrid.innerHTML =
      '<div class="empty-folder">Empty folder. Use <strong>+ New Folder</strong> or <strong>+ New File</strong> above.</div>';
    return;
  }

  entries.forEach((entry) => {
    const full = joinPath(currentDir, entry.name);
    const isDir = entry.type === 'dir';
    const card = document.createElement('div');
    card.className = 'file-card';
    card.innerHTML = `
      <button class="f-del" title="Delete">✕</button>
      <div class="f-ico">${isDir ? '📁' : '📄'}</div>
      <div class="f-name">${entry.name}</div>
      <div class="f-meta">${isDir ? 'Folder' : 'File'}</div>
    `;

    card.querySelector('.f-del').addEventListener('click', (e) => {
      e.stopPropagation();
      if (!confirm(`Delete "${entry.name}"?`)) return;
      dirCache[currentDir] = (dirCache[currentDir] || []).filter((x) => x.name !== entry.name);
      renderFiles(currentDir);
      if (isVmReady()) {
        sendCommand(` rm -rf "${full}"`, false);
        setTimeout(() => triggerBackup(), 600);
      }
      showToast(`Deleted "${entry.name}".`);
    });

    card.addEventListener('click', () => {
      if (isDir) {
        renderFiles(full);
      } else if (isVmReady()) {
        sendCommand(` /usr/local/bin/abda-sync read "${full}"`, false);
      } else {
        document.getElementById('editor-path').value = full;
        openApp('editor');
      }
    });

    fileGrid.appendChild(card);
  });
}

export function initFilesApp() {
  onOsc777((payload) => {
    if (!payload.startsWith('TREE:')) return false;
    const raw = b64ToUtf8(payload.slice(5));
    const nextCache = {};
    raw
      .split('\n')
      .filter(Boolean)
      .forEach((line) => {
        const type = line.startsWith('d:') ? 'dir' : 'file';
        const full = line.slice(2);
        if (type === 'dir' && !nextCache[full]) nextCache[full] = [];
        if (full === '/root') return;
        const parent = parentPath(full);
        const name = full.split('/').filter(Boolean).pop();
        if (!nextCache[parent]) nextCache[parent] = [];
        if (!nextCache[parent].some((e) => e.name === name)) {
          nextCache[parent].push({ type, name });
        }
      });
    Object.keys(dirCache).forEach((k) => {
      if (k === '/root' || k.startsWith('/root/')) delete dirCache[k];
    });
    Object.assign(dirCache, nextCache);
    renderFiles(currentDir);
    return true;
  });

  onAppOpen((appId) => {
    if (appId === 'files') renderFiles(currentDir);
  });

  document.querySelectorAll('#win-files .side-item').forEach((el) => {
    el.addEventListener('click', () => renderFiles(el.dataset.dir));
  });

  document.getElementById('files-up-btn')?.addEventListener('click', () => {
    renderFiles(parentPath(currentDir));
  });

  document.getElementById('files-refresh-btn')?.addEventListener('click', () => {
    if (isVmReady()) sendCommand(' /usr/local/bin/abda-sync tree /root', false);
    showToast('Syncing files...');
  });

  document.getElementById('files-new-folder-btn')?.addEventListener('click', () => {
    const name = prompt('New folder name:');
    if (!name) return;
    const clean = name.trim().replace(/[\/\\]/g, '');
    if (!clean) return;
    const full = joinPath(currentDir, clean);
    dirCache[currentDir] = dirCache[currentDir] || [];
    if (!dirCache[currentDir].some((x) => x.name === clean)) {
      dirCache[currentDir].push({ type: 'dir', name: clean });
    }
    dirCache[full] = dirCache[full] || [];
    renderFiles(currentDir);
    if (isVmReady()) {
      sendCommand(` mkdir -p "${full}"`, false);
      setTimeout(() => triggerBackup(), 600);
    }
    showToast(`Folder "${clean}" created in ${currentDir}!`);
  });

  document.getElementById('files-new-file-btn')?.addEventListener('click', () => {
    const name = prompt('New file name (e.g. notes.txt):');
    if (!name) return;
    const clean = name.trim().replace(/[\/\\]/g, '');
    if (!clean) return;
    const full = joinPath(currentDir, clean);
    dirCache[currentDir] = dirCache[currentDir] || [];
    if (!dirCache[currentDir].some((x) => x.name === clean)) {
      dirCache[currentDir].push({ type: 'file', name: clean });
    }
    renderFiles(currentDir);
    document.getElementById('editor-path').value = full;
    document.getElementById('editor-area').value = '';
    openApp('editor');
    if (isVmReady()) {
      sendCommand(` touch "${full}"`, false);
      setTimeout(() => triggerBackup(), 600);
    }
    showToast(`File "${clean}" created!`);
  });

  document.getElementById('files-open-term')?.addEventListener('click', () => {
    sendCommand(`cd "${currentDir}" && ls -la`, true);
  });

  renderFiles('/root');
}
