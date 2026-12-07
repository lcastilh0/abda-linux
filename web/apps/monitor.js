import { onOsc777, sendCommand, isVmReady, activeRamMB } from '../core/runtime.js';
import { b64ToUtf8 } from '../core/utils.js';

export function initMonitorApp() {
  const monUptime = document.getElementById('mon-uptime');
  const monMem = document.getElementById('mon-mem');
  const monMemBar = document.getElementById('mon-mem-bar');
  const monCpu = document.getElementById('mon-cpu');
  const monDisk = document.getElementById('mon-disk');
  const bootStartedAt = Date.now();
  let hasRealStats = false;

  onOsc777((payload) => {
    if (!payload.startsWith('STATS:')) return false;
    const decoded = b64ToUtf8(payload.slice(6));
    const [memUsed, memTotal, cpus, load, disk, up] = decoded.split('|');
    if (!memTotal) return true;
    hasRealStats = true;
    const used = Number(memUsed) || 0;
    const total = Math.max(1, Number(memTotal) || activeRamMB);
    const pct = Math.min(100, Math.max(4, Math.round((used / total) * 100)));
    if (monMem) monMem.textContent = `${used} MB / ${total} MB (${pct}%)`;
    if (monMemBar) monMemBar.style.width = `${pct}%`;
    if (monCpu) monCpu.textContent = `${cpus} vCPU • load ${load}`;
    if (monDisk) monDisk.textContent = disk || '-';
    if (monUptime && up) monUptime.textContent = up;
    return true;
  });

  document.getElementById('mon-refresh-btn')?.addEventListener('click', () => {
    if (isVmReady()) sendCommand(' /usr/local/bin/abda-sync stats', false);
  });

  document.getElementById('mon-run-ps')?.addEventListener('click', () => {
    sendCommand('free -h && echo "" && ps aux', true);
  });

  document.getElementById('about-run-fetch')?.addEventListener('click', () => {
    sendCommand('abdafetch', true);
  });

  setInterval(() => {
    if (hasRealStats) return;
    const secs = Math.floor((Date.now() - bootStartedAt) / 1000);
    if (monUptime) {
      monUptime.textContent = `${Math.floor(secs / 60)}m ${String(secs % 60).padStart(2, '0')}s`;
    }
  }, 1500);
}
