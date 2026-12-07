import { sendCommand, isVmReady } from '../core/runtime.js';
import { showToast } from '../core/utils.js';
import { setWallpaper } from './settings.js';
import { triggerBackup } from '../services/storage.js';

const INSTALLED_KEY = 'abda-installed-ext';

function getInstalled() {
  try {
    return JSON.parse(localStorage.getItem(INSTALLED_KEY) || '[]');
  } catch {
    return [];
  }
}

function setInstalled(list) {
  localStorage.setItem(INSTALLED_KEY, JSON.stringify(list));
}

export async function initStoreApp() {
  const grid = document.getElementById('store-grid');
  if (!grid) return;

  let items = [];
  try {
    const res = await fetch('./registry.json');
    items = await res.json();
  } catch (err) {
    grid.innerHTML = '<div class="empty-folder">Could not load Abda Registry.</div>';
    return;
  }

  const render = () => {
    const installed = getInstalled();
    grid.innerHTML = '';
    items.forEach((item) => {
      const isInstalled = installed.includes(item.id);
      const card = document.createElement('div');
      card.className = 'stat-card';
      card.style.display = 'flex';
      card.style.flexDirection = 'column';
      card.style.gap = '8px';
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center">
          <strong style="font-size:13px">${item.name}</strong>
          <span style="font-size:10.5px;color:var(--mint);text-transform:uppercase">${item.type}</span>
        </div>
        <div style="font-size:11.5px;color:var(--muted);line-height:1.4;flex:1">${item.description}</div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px">
          <span style="font-size:11px;color:var(--muted)">v${item.version}</span>
          <button class="${isInstalled ? 'btn-ghost' : 'btn-primary'}" type="button">${isInstalled ? 'Installed ✓' : 'Install'}</button>
        </div>
      `;

      card.querySelector('button').addEventListener('click', () => {
        if (item.type === 'theme' && item.wpClass) {
          setWallpaper(item.wpClass);
        } else if (item.cmd) {
          if (!isVmReady()) {
            showToast('Wait for Abda Linux to finish starting...');
            return;
          }
          sendCommand(item.cmd, item.type === 'package');
          if (item.type === 'starter') setTimeout(() => triggerBackup(), 900);
        }
        if (!isInstalled) {
          setInstalled([...installed, item.id]);
        }
        render();
        showToast(`${item.name} installed!`);
      });

      grid.appendChild(card);
    });
  };

  render();
}
