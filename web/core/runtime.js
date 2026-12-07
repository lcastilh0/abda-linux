import '../vendor/xterm.js';
import '../vendor/xterm-pty.js';
import '../arg-module.js';
import initEmscriptenModule from '../out.js';
import { openApp, onAppOpen } from './wm.js';
import { showToast } from './utils.js';

export const DEFAULT_RAM_MB = 512;
export const DEFAULT_CPUS = 4;

export const activeRamMB = parseInt(localStorage.getItem('abda-ram-mb') || String(DEFAULT_RAM_MB), 10);
export const activeCpus = parseInt(localStorage.getItem('abda-cpus') || String(DEFAULT_CPUS), 10);

let xtermInstance = null;
let vmReady = false;
const oscHandlers = [];
const readyListeners = [];

export function isVmReady() {
  return vmReady;
}

export function onOsc777(handler) {
  oscHandlers.push(handler);
}

export function onVmReady(cb) {
  if (vmReady) cb();
  else readyListeners.push(cb);
}

export function sendCommand(cmd, focusTerm = true) {
  if (focusTerm) openApp('terminal');
  if (!xtermInstance) return;
  xtermInstance.paste(cmd + '\r');
  if (focusTerm) xtermInstance.focus();
}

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
    if (incIdx !== -1) args.splice(incIdx, 2);
  }

  Module['arguments'] = args;
}

export function initRuntime() {
  const statusDot = document.getElementById('vm-dot');
  const statusText = document.getElementById('vm-status');
  const monStatus = document.getElementById('mon-status');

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

  xtermInstance.parser.registerOscHandler(777, (data) => {
    for (const h of oscHandlers) {
      if (h(data)) return true;
    }
    return false;
  });

  const termMount = document.getElementById('terminal-mount');
  xtermInstance.open(termMount);

  const fitTerminal = () => {
    if (!xtermInstance || !termMount.clientWidth || !termMount.clientHeight) return;
    const dims = xtermInstance._core?._renderService?.dimensions?.css?.cell;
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

  onAppOpen((appId) => {
    if (appId === 'terminal' && xtermInstance) {
      setTimeout(() => xtermInstance.focus(), 50);
    }
  });

  xtermInstance.writeln('\x1b[1;36mAbda Linux 1.0\x1b[0m');
  xtermInstance.writeln('\x1b[90mStarting system...\x1b[0m\r\n');

  const { master, slave } = openpty();
  xtermInstance.loadAddon(master);

  const markReady = () => {
    if (vmReady) return;
    vmReady = true;
    statusText.textContent = 'Abda Online';
    statusDot.classList.add('online');
    if (monStatus) monStatus.textContent = 'Online';
    showToast('Abda Linux 1.0 is ready!');
    readyListeners.splice(0).forEach((cb) => cb());
  };

  Module.pty = slave;
  Module['mainScriptUrlOrBlob'] = location.origin + '/out.js';
  Module['setStatus'] = (text) => {
    if (text) {
      statusText.textContent = 'Loading...';
    } else {
      markReady();
    }
  };

  const wsHost = location.hostname || '127.0.0.1';
  const genmac = () =>
    '02:XX:XX:XX:XX:XX'.replace(/X/g, () => '0123456789ABCDEF'.charAt(Math.floor(Math.random() * 16)));

  Module['websocket'] = { url: `ws://${wsHost}:8888` };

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
      markReady();
    } catch (err) {
      statusText.textContent = 'Error';
      xtermInstance.writeln('\r\n\x1b[1;31mError:\x1b[0m ' + (err?.message || err));
      console.error(err);
    }
  })();
}
