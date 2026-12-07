import { initClock } from './core/utils.js';
import { initWindowManager, openApp } from './core/wm.js';
import { initRuntime } from './core/runtime.js';
import { initPersistenceService } from './services/storage.js';
import { initFilesApp } from './apps/files.js';
import { initEditorApp } from './apps/editor.js';
import { initMonitorApp } from './apps/monitor.js';
import { initSettingsApp } from './apps/settings.js';
import { initGitApp } from './apps/git.js';
import { initStoreApp } from './apps/store.js';

// Boot Abda Desktop modular subsystems
initClock();
initWindowManager();
initPersistenceService();
initSettingsApp();
initFilesApp();
initEditorApp();
initMonitorApp();
initGitApp();
initStoreApp();
initRuntime();

openApp('terminal');
