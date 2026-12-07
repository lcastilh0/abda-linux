import { sendCommand, isVmReady, activeRamMB } from '../core/runtime.js';

export function initMonitorApp() {
  const monUptime = document.getElementById('mon-uptime');
  const monMem = document.getElementById('mon-mem');
  const monMemBar = document.getElementById('mon-mem-bar');
  const bootStartedAt = Date.now();

  document.getElementById('mon-run-ps')?.addEventListener('click', () => {
    sendCommand('free -h && echo "" && ps aux', true);
  });
  document.getElementById('about-run-fetch')?.addEventListener('click', () => {
    sendCommand('abdafetch', true);
  });

  setInterval(() => {
    const secs = Math.floor((Date.now() - bootStartedAt) / 1000);
    if (monUptime) {
      monUptime.textContent = `${Math.floor(secs / 60)}m ${String(secs % 60).padStart(2, '0')}s`;
    }
    if (!monMem || !monMemBar) return;
    if (performance && performance.memory) {
      const usedMB = Math.round(performance.memory.usedJSHeapSize / (1024 * 1024));
      const totalMB = Math.round(performance.memory.jsHeapSizeLimit / (1024 * 1024));
      monMem.textContent = `${usedMB} MB`;
      monMemBar.style.width = `${Math.min(100, Math.max(8, Math.round((usedMB / Math.max(1, totalMB)) * 100)))}%`;
    } else {
      monMem.textContent = isVmReady() ? `${activeRamMB} MB` : 'Loading...';
      monMemBar.style.width = isVmReady() ? '36%' : '15%';
    }
  }, 1500);
}
