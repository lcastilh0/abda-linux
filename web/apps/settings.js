import { openApp } from '../core/wm.js';
import { onOsc777, activeRamMB, activeCpus } from '../core/runtime.js';
import { b64ToUtf8, showToast } from '../core/utils.js';
import { triggerBackup, clearBackupFromDb } from '../services/storage.js';

const validWallpapers = ['wp-blue', 'wp-ocean', 'wp-charcoal', 'wp-indigo'];

export function setWallpaper(wpClass) {
  const desktopEl = document.getElementById('desktop');
  const chosen = validWallpapers.includes(wpClass) ? wpClass : 'wp-blue';
  desktopEl.className = chosen;
  localStorage.setItem('abda-blue-wp', chosen);
  document.querySelectorAll('.wp-card').forEach((c) => {
    c.classList.toggle('active', c.dataset.wp === chosen);
  });
}

export function initSettingsApp() {
  // Wallpapers
  setWallpaper(localStorage.getItem('abda-blue-wp') || 'wp-blue');
  document.querySelectorAll('.wp-card').forEach((card) => {
    card.addEventListener('click', () => {
      setWallpaper(card.dataset.wp);
      showToast('Wallpaper updated!');
    });
  });

  // Hardware (CPU & RAM)
  const cfgRamEl = document.getElementById('cfg-ram');
  const cfgCpusEl = document.getElementById('cfg-cpus');
  const hwBadgeEl = document.getElementById('hw-badge');

  if (cfgRamEl) cfgRamEl.value = String(activeRamMB);
  if (cfgCpusEl) cfgCpusEl.value = String(activeCpus);
  if (hwBadgeEl) hwBadgeEl.textContent = `${activeCpus} vCPU • ${activeRamMB} MB`;

  document.getElementById('cfg-apply-btn')?.addEventListener('click', () => {
    localStorage.setItem('abda-ram-mb', cfgRamEl.value);
    localStorage.setItem('abda-cpus', cfgCpusEl.value);
    location.reload();
  });

  // Persistent storage buttons
  document.getElementById('cfg-save-fs-btn')?.addEventListener('click', () => {
    triggerBackup();
  });

  document.getElementById('cfg-clear-fs-btn')?.addEventListener('click', async () => {
    if (!confirm('Clear all saved browser files in /root?')) return;
    await clearBackupFromDb();
    showToast('Saved storage cleared.');
  });

  // OSC 777 desktop control handlers (abda theme / open / notify)
  onOsc777((payload) => {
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
  });
}
