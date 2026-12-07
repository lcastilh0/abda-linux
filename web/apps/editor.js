import { openApp } from '../core/wm.js';
import { onOsc777, sendCommand, isVmReady } from '../core/runtime.js';
import { b64ToUtf8, utf8ToB64, showToast } from '../core/utils.js';
import { parentPath } from './files.js';
import { triggerBackup } from '../services/storage.js';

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
    sendCommand(`mkdir -p "${dir}" && echo '${b64}' | base64 -d > "${targetPath}" && ${runner}`, true);
    setTimeout(() => triggerBackup(), 900);
    showToast(`Running ${name}...`);
  } else {
    if (isVmReady()) {
      sendCommand(` mkdir -p "${dir}" && echo '${b64}' | base64 -d > "${targetPath}"`, false);
      setTimeout(() => triggerBackup(), 700);
    }
    showToast(`Saved to ${targetPath}!`);
  }
}

export function initEditorApp() {
  onOsc777((payload) => {
    if (!payload.startsWith('READ:')) return false;
    const rest = payload.slice(5);
    const sep = rest.indexOf(':');
    if (sep === -1) return true;
    const filePath = b64ToUtf8(rest.slice(0, sep));
    const content = b64ToUtf8(rest.slice(sep + 1));
    document.getElementById('editor-path').value = filePath;
    document.getElementById('editor-area').value = content;
    openApp('editor');
    return true;
  });

  document.getElementById('editor-save-btn')?.addEventListener('click', () => saveEditorFile(false));
  document.getElementById('editor-run-btn')?.addEventListener('click', () => saveEditorFile(true));
}
