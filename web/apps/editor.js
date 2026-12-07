import { openApp } from '../core/wm.js';
import { onOsc777, sendCommand, isVmReady } from '../core/runtime.js';
import { b64ToUtf8, utf8ToB64, showToast } from '../core/utils.js';
import { parentPath } from './files.js';
import { triggerBackup } from '../services/storage.js';

function escapeHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function detectLang(path) {
  if (path.endsWith('.py')) return 'python';
  if (path.endsWith('.js') || path.endsWith('.mjs') || path.endsWith('.ts')) return 'js';
  if (path.endsWith('.sh') || path.endsWith('.bash')) return 'bash';
  if (path.endsWith('.json')) return 'json';
  if (path.endsWith('.md')) return 'md';
  return 'text';
}

function highlightCode(code, lang) {
  let html = escapeHtml(code);
  if (lang === 'text') return html + '\n';

  // Protect strings & comments with placeholders
  const tokens = [];
  const stash = (cls, text) => {
    const id = `\u0000${tokens.length}\u0000`;
    tokens.push(`<span class="hl-${cls}">${text}</span>`);
    return id;
  };

  if (lang === 'python' || lang === 'bash') {
    html = html.replace(/(#[^\n]*)/g, (m) => stash('comment', m));
  } else if (lang === 'js') {
    html = html.replace(/(\/\/[^\n]*|\/\*[\s\S]*?\*\/)/g, (m) => stash('comment', m));
  }

  html = html.replace(/(&quot;[^&]*?&quot;|"[^"\n]*"|'[^'\n]*'|`[^`]*`)/g, (m) => stash('string', m));

  if (lang === 'python') {
    html = html.replace(
      /\b(def|class|import|from|as|return|if|elif|else|for|while|in|try|except|finally|with|lambda|True|False|None|and|or|not|pass|break|continue|async|await)\b/g,
      '<span class="hl-kw">$1</span>'
    );
    html = html.replace(/\b(print|len|range|int|str|list|dict|set|open|type)\b/g, '<span class="hl-fn">$1</span>');
  } else if (lang === 'js') {
    html = html.replace(
      /\b(const|let|var|function|return|if|else|for|while|import|export|from|default|async|await|try|catch|new|class|true|false|null|undefined)\b/g,
      '<span class="hl-kw">$1</span>'
    );
    html = html.replace(/\b(console|document|window|JSON|Promise|Math|Array|Object)\b/g, '<span class="hl-fn">$1</span>');
  } else if (lang === 'bash') {
    html = html.replace(
      /\b(if|then|else|elif|fi|for|do|done|while|case|esac|in|function|export|local|return|exit)\b/g,
      '<span class="hl-kw">$1</span>'
    );
    html = html.replace(/\b(echo|printf|cd|ls|mkdir|rm|cp|mv|cat|grep|awk|sed|chmod|sudo|abda|git|python3|node)\b/g, '<span class="hl-fn">$1</span>');
  } else if (lang === 'md') {
    html = html.replace(/^(#{1,6}\s[^\n]*)/gm, '<span class="hl-kw">$1</span>');
  }

  html = html.replace(/\b(\d+(\.\d+)?)\b/g, '<span class="hl-num">$1</span>');
  html = html.replace(/\u0000(\d+)\u0000/g, (_, i) => tokens[Number(i)]);
  return html + '\n';
}

function updateHighlight() {
  const area = document.getElementById('editor-area');
  const pre = document.getElementById('editor-highlight');
  const langBadge = document.getElementById('editor-lang');
  const path = document.getElementById('editor-path')?.value || '';
  if (!area || !pre) return;
  const lang = detectLang(path);
  if (langBadge) langBadge.textContent = lang.toUpperCase();
  pre.innerHTML = highlightCode(area.value, lang);
}

function saveEditorFile(runAfter = false) {
  const targetPath = document.getElementById('editor-path').value.trim() || '/root/Documents/note.txt';
  const content = document.getElementById('editor-area').value;
  const dir = parentPath(targetPath);
  const name = targetPath.split('/').filter(Boolean).pop();
  const b64 = utf8ToB64(content);

  if (runAfter) {
    let runner = `chmod +x "${targetPath}" && bash "${targetPath}"`;
    if (targetPath.endsWith('.py')) runner = `python3 "${targetPath}"`;
    else if (targetPath.endsWith('.js') || targetPath.endsWith('.mjs')) runner = `node "${targetPath}"`;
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
  const area = document.getElementById('editor-area');
  const pre = document.getElementById('editor-highlight');
  const pathInput = document.getElementById('editor-path');

  if (area && pre) {
    area.addEventListener('input', updateHighlight);
    area.addEventListener('scroll', () => {
      pre.scrollTop = area.scrollTop;
      pre.scrollLeft = area.scrollLeft;
    });
    area.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        const s = area.selectionStart;
        const end = area.selectionEnd;
        area.value = area.value.slice(0, s) + '  ' + area.value.slice(end);
        area.selectionStart = area.selectionEnd = s + 2;
        updateHighlight();
      }
    });
  }
  pathInput?.addEventListener('input', updateHighlight);
  updateHighlight();

  onOsc777((payload) => {
    if (!payload.startsWith('READ:')) return false;
    const rest = payload.slice(5);
    const sep = rest.indexOf(':');
    if (sep === -1) return true;
    const filePath = b64ToUtf8(rest.slice(0, sep));
    const content = b64ToUtf8(rest.slice(sep + 1));
    document.getElementById('editor-path').value = filePath;
    document.getElementById('editor-area').value = content;
    updateHighlight();
    openApp('editor');
    return true;
  });

  document.getElementById('editor-save-btn')?.addEventListener('click', () => saveEditorFile(false));
  document.getElementById('editor-run-btn')?.addEventListener('click', () => saveEditorFile(true));
}
