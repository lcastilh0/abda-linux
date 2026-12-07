import { onOsc777, sendCommand, isVmReady } from '../core/runtime.js';
import { b64ToUtf8, showToast } from '../core/utils.js';
import { triggerBackup } from '../services/storage.js';

export function initGitApp() {
  const repoInput = document.getElementById('git-repo-path');
  const branchEl = document.getElementById('git-branch');
  const statusEl = document.getElementById('git-status-out');
  const logEl = document.getElementById('git-log-out');
  const msgInput = document.getElementById('git-commit-msg');

  const refreshRepo = () => {
    const dir = repoInput?.value.trim() || '/root/Projects';
    if (!isVmReady()) {
      showToast('System is still starting...');
      return;
    }
    sendCommand(` /usr/local/bin/abda-sync git "${dir}"`, false);
  };

  onOsc777((payload) => {
    if (!payload.startsWith('GIT:')) return false;
    const decoded = b64ToUtf8(payload.slice(4));
    if (decoded.startsWith('NOT_A_REPO|')) {
      const dir = decoded.split('|')[1] || '';
      if (branchEl) branchEl.textContent = 'No repository';
      if (statusEl) statusEl.textContent = `No Git repository found at ${dir}.\nClick "Init Repo" or run "abda new my-app".`;
      if (logEl) logEl.textContent = '';
      return true;
    }

    const lines = decoded.split('\n');
    const branch = (lines[0] || '').replace(/^OK\|/, '') || 'main';
    const statusIdx = decoded.indexOf('---STATUS---\n');
    const logIdx = decoded.indexOf('\n---LOG---\n');
    const diffIdx = decoded.indexOf('\n---DIFF---\n');

    const statusText = statusIdx !== -1 && logIdx !== -1 ? decoded.slice(statusIdx + 13, logIdx).trim() : '';
    const logText = logIdx !== -1 && diffIdx !== -1 ? decoded.slice(logIdx + 10, diffIdx).trim() : '';

    if (branchEl) branchEl.textContent = `Branch: ${branch}`;
    if (statusEl) statusEl.textContent = statusText || 'Working tree clean.';
    if (logEl) logEl.textContent = logText || 'No commits yet.';
    return true;
  });

  document.getElementById('git-refresh-btn')?.addEventListener('click', refreshRepo);

  document.getElementById('git-init-btn')?.addEventListener('click', () => {
    const dir = repoInput?.value.trim() || '/root/Projects/my-repo';
    if (!isVmReady()) return;
    sendCommand(` mkdir -p "${dir}" && git -C "${dir}" init && /usr/local/bin/abda-sync git "${dir}"`, false);
    setTimeout(() => triggerBackup(), 700);
    showToast(`Initialized Git repo at ${dir}`);
  });

  document.getElementById('git-commit-btn')?.addEventListener('click', () => {
    const dir = repoInput?.value.trim() || '/root/Projects';
    const msg = (msgInput?.value.trim() || 'Update from Abda Git').replace(/"/g, '\\"');
    if (!isVmReady()) return;
    sendCommand(
      ` git -C "${dir}" config user.name "Abda User" && git -C "${dir}" config user.email "user@abda.local" && git -C "${dir}" add -A && git -C "${dir}" commit -m "${msg}" && /usr/local/bin/abda-sync git "${dir}"`,
      false
    );
    if (msgInput) msgInput.value = '';
    setTimeout(() => triggerBackup(), 900);
    showToast('Committed changes!');
  });
}
