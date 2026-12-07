import './vendor/xterm.js';
import './vendor/xterm-pty.js';
import './arg-module.js';
import initEmscriptenModule from './out.js';

// ---------- Clock ----------
const clockEl = document.getElementById('clock');
function updateClock() {
  const now = new Date();
  const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
  const dateStr = now.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit' });
  clockEl.innerHTML = `${timeStr}<small>${dateStr}</small>`;
}
updateClock();
setInterval(updateClock, 15000);

// ---------- Toast ----------
const toastEl = document.getElementById('toast');
let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2800);
}

// ---------- UTF-8 Base64 helpers ----------
function b64ToUtf8(b64) {
  if (!b64) return '';
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

function utf8ToB64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
}

// ---------- Window Manager + Panel Window List ----------
let topZ = 100;
const windows = new Map();
const windowListEl = document.getElementById('window-list');

function renderWindowList() {
  windowListEl.innerHTML = '';
  windows.forEach((win, id) => {
    if (win.dataset.opened !== '1') return;
    const isHidden = win.classList.contains('hidden');
    const isFocused = win.classList.contains('focused') && !isHidden;
    const tab = document.createElement('button');
    tab.className = `win-tab${isFocused ? ' active' : ''}`;
    tab.innerHTML = `<span>${win.dataset.icon || '🪟'}</span><span>${win.dataset.title || id}</span>`;
    tab.addEventListener('click', () => {
      if (isFocused) {
        win.classList.add('hidden');
        renderWindowList();
      } else {
        openApp(id);
      }
    });
    windowListEl.appendChild(tab);
  });
}

function focusWindow(win) {
  document.querySelectorAll('.window').forEach((w) => w.classList.remove('focused'));
  topZ += 1;
  win.style.zIndex = topZ;
  win.classList.add('focused');
  renderWindowList();
}

export function openApp(appId) {
  const win = windows.get(appId);
  if (!win) return;
  win.dataset.opened = '1';
  win.classList.remove('hidden');
  focusWindow(win);
  closeMenu();
  if (appId === 'terminal' && xtermInstance) {
    setTimeout(() => xtermInstance.focus(), 50);
  }
  if (appId === 'files') {
    renderFiles(currentDir);
  }
}

function initWindows() {
  document.querySelectorAll('.window').forEach((win) => {
    const id = win.dataset.app;
    windows.set(id, win);

    win.addEventListener('mousedown', () => focusWindow(win));

    const header = win.querySelector('.win-header');
    const minBtn = win.querySelector('.win-btn.min');
    const maxBtn = win.querySelector('.win-btn.max');
    const closeBtn = win.querySelector('.win-btn.close');
    const resizer = win.querySelector('.win-resize');

    minBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      win.classList.add('hidden');
      renderWindowList();
    });

    closeBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      win.classList.add('hidden');
      win.dataset.opened = '0';
      renderWindowList();
    });

    maxBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      win.classList.toggle('maximized');
      focusWindow(win);
    });

    header.addEventListener('dblclick', () => {
      win.classList.toggle('maximized');
    });

    let drag = null;
    header.addEventListener('mousedown', (e) => {
      if (e.target.closest('.win-controls') || win.classList.contains('maximized')) return;
      focusWindow(win);
      drag = {
        startX: e.clientX,
        startY: e.clientY,
        origLeft: win.offsetLeft,
        origTop: win.offsetTop,
      };
    });
    window.addEventListener('mousemove', (e) => {
      if (!drag) return;
      win.style.left = `${Math.max(0, drag.origLeft + (e.clientX - drag.startX))}px`;
      win.style.top = `${Math.max(0, drag.origTop + (e.clientY - drag.startY))}px`;
    });
    window.addEventListener('mouseup', () => {
      drag = null;
    });

    if (resizer) {
      let resize = null;
      resizer.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        if (win.classList.contains('maximized')) return;
        focusWindow(win);
        resize = {
          startX: e.clientX,
          startY: e.clientY,
          origW: win.offsetWidth,
          origH: win.offsetHeight,
        };
      });
      window.addEventListener('mousemove', (e) => {
        if (!resize) return;
        win.style.width = `${Math.max(380, resize.origW + (e.clientX - resize.startX))}px`;
        win.style.height = `${Math.max(250, resize.origH + (e.clientY - resize.startY))}px`;
      });
      window.addEventListener('mouseup', () => {
        resize = null;
      });
    }
  });
}

// ---------- Cinnamon Start Menu ----------
const mintMenu = document.getElementById('mint-menu');
const menuBtn = document.getElementById('menu-btn');
const menuSearch = document.getElementById('menu-search');
let activeCategory = 'all';

function closeMenu() {
  mintMenu.classList.remove('open');
  menuBtn.classList.remove('active');
}

function applyMenuFilter() {
  const term = menuSearch.value.trim().toLowerCase();
  document.querySelectorAll('#menu-apps .menu-item').forEach((item) => {
    const matchesCat = activeCategory === 'all' || item.dataset.cat === activeCategory;
    const text = (item.textContent + ' ' + (item.dataset.keywords || '')).toLowerCase();
    const matchesSearch = !term || text.includes(term);
    item.style.display = matchesCat && matchesSearch ? 'flex' : 'none';
  });
}

menuBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  const isOpen = mintMenu.classList.toggle('open');
  menuBtn.classList.toggle('active', isOpen);
  if (isOpen) {
    menuSearch.value = '';
    activeCategory = 'all';
    document.querySelectorAll('.cat-btn').forEach((b) => b.classList.toggle('active', b.dataset.cat === 'all'));
    applyMenuFilter();
    setTimeout(() => menuSearch.focus(), 30);
  }
});

document.addEventListener('click', (e) => {
  if (!e.target.closest('#mint-menu') && !e.target.closest('#menu-btn')) {
    closeMenu();
  }
});

document.querySelectorAll('.cat-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    activeCategory = btn.dataset.cat;
    document.querySelectorAll('.cat-btn').forEach((b) => b.classList.toggle('active', b === btn));
    applyMenuFilter();
  });
});

menuSearch.addEventListener('input', applyMenuFilter);

document.querySelectorAll('[data-app]').forEach((el) => {
  if (el.classList.contains('window')) return;
  el.addEventListener('click', () => openApp(el.dataset.app));
});

document.getElementById('show-desktop-btn').addEventListener('click', () => {
  const anyVisible = Array.from(windows.values()).some((w) => !w.classList.contains('hidden'));
  windows.forEach((w) => {
    if (anyVisible) {
      w.classList.add('hidden');
    } else if (w.dataset.opened === '1') {
      w.classList.remove('hidden');
    }
  });
  renderWindowList();
});

document.getElementById('menu-restart-btn').addEventListener('click', () => location.reload());

// ---------- Wallpapers (Abda Blue default) ----------
const desktopEl = document.getElementById('desktop');
const validWallpapers = ['wp-blue', 'wp-ocean', 'wp-charcoal', 'wp-indigo'];

function setWallpaper(wpClass) {
  const chosen = validWallpapers.includes(wpClass) ? wpClass : 'wp-blue';
  desktopEl.className = chosen;
  localStorage.setItem('abda-blue-wp', chosen);
  document.querySelectorAll('.wp-card').forEach((c) => {
    c.classList.toggle('active', c.dataset.wp === chosen);
  });
}
setWallpaper(localStorage.getItem('abda-blue-wp') || 'wp-blue');

document.querySelectorAll('.wp-card').forEach((card) => {
  card.addEventListener('click', () => {
    setWallpaper(card.dataset.wp);
    showToast('Wallpaper updated!');
  });
});

// ---------- Hardware Config (CPU & RAM) ----------
const DEFAULT_RAM_MB = 512;
const DEFAULT_CPUS = 4;

const cfgRamEl = document.getElementById('cfg-ram');
const cfgCpusEl = document.getElementById('cfg-cpus');
const hwBadgeEl = document.getElementById('hw-badge');

const activeRamMB = parseInt(localStorage.getItem('abda-ram-mb') || String(DEFAULT_RAM_MB), 10);
const activeCpus = parseInt(localStorage.getItem('abda-cpus') || String(DEFAULT_CPUS), 10);

cfgRamEl.value = String(activeRamMB);
cfgCpusEl.value = String(activeCpus);
hwBadgeEl.textContent = `${activeCpus} vCPU • ${activeRamMB} MB`;

document.getElementById('cfg-apply-btn').addEventListener('click', () => {
  localStorage.setItem('abda-ram-mb', cfgRamEl.value);
  localStorage.setItem('abda-cpus', cfgCpusEl.value);
  location.reload();
});

function applyQemuHardwareArgs() {
  if (!Array.isArray(Module['arguments'])) return;
  const args = [...Module['arguments']];

  const mIdx = args.indexOf('-m');
  const smpIdx = args.indexOf('-smp');
  const snapMem = mIdx !== -1 ? args[mIdx + 1] : `${DEFAULT_RAM_MB}M`;
  const snapSmp = smpIdx !== -1 ? args[smpIdx + 1] : `${DEFAULT_CPUS},sockets=${DEFAULT_CPUS}`;

  const desiredMem = `${activeRamMB}M`;
  const desiredSmp = `${activeCpus},sockets=${activeCpus}`;

  if (mIdx !== -1) args[mIdx + 1] = desiredMem;
  if (smpIdx !== -1) args[smpIdx + 1] = desiredSmp;

  if (desiredMem !== snapMem || desiredSmp !== snapSmp) {
    const incIdx = args.indexOf('-incoming');
    if (incIdx !== -1) {
      args.splice(incIdx, 2);
    }
  }

  Module['arguments'] = args;
}

// ---------- Real Linux Filesystem Cache (synced via OSC 777) ----------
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
const fileGrid = document.getElementById('file-grid');
const pathLabel = document.getElementById('files-path');

function joinPath(dir, name) {
  return dir === '/' ? `/${name}` : `${dir}/${name}`;
}

function parentPath(path) {
  if (path === '/') return '/';
  const parts = path.split('/').filter(Boolean);
  parts.pop();
  return parts.length ? '/' + parts.join('/') : '/';
}

function requestLinuxDir(dir) {
  if (!vmReady) return;
  sendCommandToAbda(` /usr/local/bin/abda-sync ls "${dir}"`, false);
}

function requestLinuxRead(filePath) {
  if (!vmReady) return;
  sendCommandToAbda(` /usr/local/bin/abda-sync read "${filePath}"`, false);
}

function handleOsc777(payload) {
  if (payload.startsWith('TREE:')) {
    const raw = b64ToUtf8(payload.slice(5));
    const nextCache = {};
    raw
      .split('\n')
      .filter(Boolean)
      .forEach((line) => {
        const type = line.startsWith('d:') ? 'dir' : 'file';
        const full = line.slice(2);
        if (type === 'dir' && !nextCache[full]) {
          nextCache[full] = [];
        }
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
  }

  if (payload.startsWith('READ:')) {
    const rest = payload.slice(5);
    const sep = rest.indexOf(':');
    if (sep === -1) return true;
    const filePath = b64ToUtf8(rest.slice(0, sep));
    const content = b64ToUtf8(rest.slice(sep + 1));
    document.getElementById('editor-path').value = filePath;
    document.getElementById('editor-area').value = content;
    openApp('editor');
    return true;
  }

  if (payload.startsWith('THEME:')) {
    setWallpaper(payload.slice(6).trim());
    showToast('Theme updated from Terminal!');
    return true;
  }

  if (payload.startsWith('OPEN:')) {
    openApp(payload.slice(5).trim());
    return true;
  }

  if (payload.startsWith('NOTIFY:')) {
    showToast(b64ToUtf8(payload.slice(7)));
    return true;
  }
  return false;
}

function renderFiles(dir) {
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
      if (vmReady) {
        sendCommandToAbda(` rm -rf "${full}"`, false);
      }
      showToast(`Deleted "${entry.name}".`);
    });

    card.addEventListener('click', () => {
      if (isDir) {
        renderFiles(full);
      } else if (vmReady) {
        requestLinuxRead(full);
      } else {
        document.getElementById('editor-path').value = full;
        openApp('editor');
      }
    });

    fileGrid.appendChild(card);
  });
}

// ---------- Abda Linux Terminal ----------
const statusDot = document.getElementById('vm-dot');
const statusText = document.getElementById('vm-status');
const monStatus = document.getElementById('mon-status');
const monUptime = document.getElementById('mon-uptime');
const monMem = document.getElementById('mon-mem');
const monMemBar = document.getElementById('mon-mem-bar');

let xtermInstance = null;
let vmReady = false;
const bootStartedAt = Date.now();

function sendCommandToAbda(cmd, focusTerm = true) {
  if (focusTerm) openApp('terminal');
  if (!xtermInstance) return;
  xtermInstance.paste(cmd + '\r');
  if (focusTerm) xtermInstance.focus();
}

function initAbdaTerminal() {
  applyQemuHardwareArgs();

  xtermInstance = new Terminal({
    cursorBlink: true,
    fontSize: 13.5,
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    cols: 94,
    rows: 25,
    theme: {
      background: '#0d131d',
      foreground: '#e2e8f0',
      cursor: '#38bdf8',
      cyan: '#38bdf8',
      brightCyan: '#7dd3fc',
      blue: '#60a5fa',
      green: '#34d399',
      yellow: '#facc15',
    },
  });

  // Register invisible OSC 777 handler for real-time Linux filesystem sync
  xtermInstance.parser.registerOscHandler(777, (data) => handleOsc777(data));

  const termMount = document.getElementById('terminal-mount');
  xtermInstance.open(termMount);

  const fitTerminal = () => {
    if (!xtermInstance || !termMount.clientWidth || !termMount.clientHeight) return;
    const core = xtermInstance._core;
    const dims = core?._renderService?.dimensions?.css?.cell;
    const cellW = dims?.width || 8.2;
    const cellH = dims?.height || 17;
    const cols = Math.max(40, Math.floor((termMount.clientWidth - 20) / cellW));
    const rows = Math.max(12, Math.floor((termMount.clientHeight - 20) / cellH));
    if (cols !== xtermInstance.cols || rows !== xtermInstance.rows) {
      xtermInstance.resize(cols, rows);
    }
  };

  new ResizeObserver(() => fitTerminal()).observe(termMount);
  setTimeout(fitTerminal, 100);

  xtermInstance.writeln('\x1b[1;36mAbda Linux 1.0\x1b[0m');
  xtermInstance.writeln('\x1b[90mStarting system...\x1b[0m\r\n');

  const { master, slave } = openpty();
  xtermInstance.loadAddon(master);

  Module.pty = slave;
  Module['mainScriptUrlOrBlob'] = location.origin + '/out.js';
  Module['setStatus'] = (text) => {
    if (text) {
      statusText.textContent = 'Loading...';
    } else {
      vmReady = true;
      statusText.textContent = 'Abda Online';
      statusDot.classList.add('online');
      monStatus.textContent = 'Online';
      showToast('Abda Linux 1.0 is ready!');
    }
  };

  const wsHost = location.hostname || '127.0.0.1';
  const genmac = () =>
    '02:XX:XX:XX:XX:XX'.replace(/X/g, () => '0123456789ABCDEF'.charAt(Math.floor(Math.random() * 16)));

  Module['websocket'] = {
    url: `ws://${wsHost}:8888`,
  };

  let info = 't:' + Math.round(new Date() / 1000) + '\n';
  info += 'n:' + genmac() + '\n';
  Module['preRun'] = Module['preRun'] || [];
  Module['preRun'].push((mod) => {
    try {
      mod.FS.mkdir('/pack');
    } catch (e) {}
    mod.FS.writeFile('/pack/info', info);
  });

  let readableCallbacks = [];
  Module.pty.onReadable(() => {
    readableCallbacks.forEach((cb) => cb());
    readableCallbacks = [];
  });

  Module['preRun'].push((mod) => {
    mod['TTY'].stream_ops.poll = (stream, timeout, notifyCallback) => {
      if (mod.pty.readable) return 1;
      if (notifyCallback != null) {
        notifyCallback.registerCleanupFunc(() => {
          const i = readableCallbacks.indexOf(notifyCallback);
          if (i !== -1) readableCallbacks.splice(i, 1);
        });
        readableCallbacks.push(notifyCallback);
      }
      return 0;
    };
  });

  (async () => {
    try {
      await initEmscriptenModule(Module);
      vmReady = true;
      statusText.textContent = 'Abda Online';
      statusDot.classList.add('online');
      monStatus.textContent = 'Online';
    } catch (err) {
      statusText.textContent = 'Error';
      xtermInstance.writeln('\r\n\x1b[1;31mError:\x1b[0m ' + (err?.message || err));
      console.error(err);
    }
  })();
}

// ---------- File Manager Events ----------
document.querySelectorAll('#win-files .side-item').forEach((el) => {
  el.addEventListener('click', () => renderFiles(el.dataset.dir));
});

document.getElementById('files-up-btn').addEventListener('click', () => {
  renderFiles(parentPath(currentDir));
});

document.getElementById('files-refresh-btn').addEventListener('click', () => {
  if (vmReady) sendCommandToAbda(' /usr/local/bin/abda-sync tree /root', false);
  showToast('Syncing files...');
});

document.getElementById('files-new-folder-btn').addEventListener('click', () => {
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
  if (vmReady) {
    sendCommandToAbda(` mkdir -p "${full}"`, false);
  }
  showToast(`Folder "${clean}" created in ${currentDir}!`);
});

document.getElementById('files-new-file-btn').addEventListener('click', () => {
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
  if (vmReady) {
    sendCommandToAbda(` touch "${full}"`, false);
  }
  showToast(`File "${clean}" created!`);
});

document.getElementById('files-open-term').addEventListener('click', () => {
  sendCommandToAbda(`cd "${currentDir}" && ls -la`, true);
});

// ---------- Editor (saves directly to real Linux filesystem!) ----------
function saveEditorFile(runAfter = false) {
  const targetPath = document.getElementById('editor-path').value.trim() || '/root/Documents/note.txt';
  const content = document.getElementById('editor-area').value;
  const dir = parentPath(targetPath);
  const name = targetPath.split('/').filter(Boolean).pop();

  const b64 = utf8ToB64(content);
  if (runAfter) {
    const runner = targetPath.endsWith('.py')
      ? `python3 "${targetPath}"`
      : `chmod +x "${targetPath}" && bash "${targetPath}"`;
    sendCommandToAbda(`mkdir -p "${dir}" && echo '${b64}' | base64 -d > "${targetPath}" && ${runner}`, true);
    showToast(`Running ${name}...`);
  } else {
    if (vmReady) {
      sendCommandToAbda(` mkdir -p "${dir}" && echo '${b64}' | base64 -d > "${targetPath}"`, false);
    }
    showToast(`Saved to ${targetPath}!`);
  }
}

document.getElementById('editor-save-btn').addEventListener('click', () => saveEditorFile(false));
document.getElementById('editor-run-btn').addEventListener('click', () => saveEditorFile(true));

// ---------- Monitor & About ----------
document.getElementById('mon-run-ps').addEventListener('click', () => {
  sendCommandToAbda('free -h && echo "" && ps aux', true);
});
document.getElementById('about-run-fetch').addEventListener('click', () => {
  sendCommandToAbda('abdafetch', true);
});

setInterval(() => {
  const secs = Math.floor((Date.now() - bootStartedAt) / 1000);
  monUptime.textContent = `${Math.floor(secs / 60)}m ${String(secs % 60).padStart(2, '0')}s`;
  if (performance && performance.memory) {
    const usedMB = Math.round(performance.memory.usedJSHeapSize / (1024 * 1024));
    const totalMB = Math.round(performance.memory.jsHeapSizeLimit / (1024 * 1024));
    monMem.textContent = `${usedMB} MB`;
    monMemBar.style.width = `${Math.min(100, Math.max(8, Math.round((usedMB / Math.max(1, totalMB)) * 100)))}%`;
  } else {
    monMem.textContent = vmReady ? `${activeRamMB} MB` : 'Loading...';
    monMemBar.style.width = vmReady ? '36%' : '15%';
  }
}, 1500);

// ---------- Boot ----------
initWindows();
renderFiles('/root');
initAbdaTerminal();
openApp('terminal');
