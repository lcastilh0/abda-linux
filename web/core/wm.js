let topZ = 100;
const windows = new Map();
const openListeners = [];

export function onAppOpen(cb) {
  openListeners.push(cb);
}

export function renderWindowList() {
  const windowListEl = document.getElementById('window-list');
  if (!windowListEl) return;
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

export function focusWindow(win) {
  document.querySelectorAll('.window').forEach((w) => w.classList.remove('focused'));
  topZ += 1;
  win.style.zIndex = topZ;
  win.classList.add('focused');
  renderWindowList();
}

export function closeMenu() {
  document.getElementById('mint-menu')?.classList.remove('open');
  document.getElementById('menu-btn')?.classList.remove('active');
}

export function openApp(appId) {
  const win = windows.get(appId);
  if (!win) return;
  win.dataset.opened = '1';
  win.classList.remove('hidden');
  focusWindow(win);
  closeMenu();
  openListeners.forEach((cb) => cb(appId));
}

export function initWindowManager() {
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

    header.addEventListener('dblclick', () => win.classList.toggle('maximized'));

    let drag = null;
    header.addEventListener('mousedown', (e) => {
      if (e.target.closest('.win-controls') || win.classList.contains('maximized')) return;
      focusWindow(win);
      drag = { startX: e.clientX, startY: e.clientY, origLeft: win.offsetLeft, origTop: win.offsetTop };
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
        resize = { startX: e.clientX, startY: e.clientY, origW: win.offsetWidth, origH: win.offsetHeight };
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

  // Start Menu
  const mintMenu = document.getElementById('mint-menu');
  const menuBtn = document.getElementById('menu-btn');
  const menuSearch = document.getElementById('menu-search');
  let activeCategory = 'all';

  const applyMenuFilter = () => {
    const term = menuSearch.value.trim().toLowerCase();
    document.querySelectorAll('#menu-apps .menu-item').forEach((item) => {
      const matchesCat = activeCategory === 'all' || item.dataset.cat === activeCategory;
      const text = (item.textContent + ' ' + (item.dataset.keywords || '')).toLowerCase();
      item.style.display = matchesCat && (!term || text.includes(term)) ? 'flex' : 'none';
    });
  };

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
    if (!e.target.closest('#mint-menu') && !e.target.closest('#menu-btn')) closeMenu();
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

  document.getElementById('show-desktop-btn')?.addEventListener('click', () => {
    const anyVisible = Array.from(windows.values()).some((w) => !w.classList.contains('hidden'));
    windows.forEach((w) => {
      if (anyVisible) w.classList.add('hidden');
      else if (w.dataset.opened === '1') w.classList.remove('hidden');
    });
    renderWindowList();
  });

  document.getElementById('menu-restart-btn')?.addEventListener('click', () => location.reload());
}
