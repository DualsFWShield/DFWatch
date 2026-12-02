/**
 * dfws-bridge.js — DFWS-Core Integration Bridge for DFWatch
 *
 * Connects DFWatch to DFWS-Core (hosted on ui.dualsfwshield.be) while preserving
 * 100% of DFWatch's business logic, localStorage backup compatibility, and offline PWA flow.
 */

const CDN_BASE = (typeof window !== 'undefined' && window.__DFWS_CDN_BASE__)
  ? String(window.__DFWS_CDN_BASE__).replace(/\/+$/, '')
  : 'https://ui.dualsfwshield.be/DFWS-Core';

const [{ DFWSEngine }, { DFWSShell }] = await Promise.all([
  import(`${CDN_BASE}/js/dfws-engine.js`),
  import(`${CDN_BASE}/js/dfws-shell.js`)
]);

const LEGACY_THEME_STORAGE = 'dfwatch_theme';
const DFWS_STORAGE_KEY = 'dfws_theme_v1_dfwatch';

const LEGACY_TO_DFWS_PRESET = {
  auto: 'iris-void',
  default: 'iris-void',
  light: 'light',
  ocean: 'deep-ocean',
  forest: 'forest',
  blood: 'blood',
  sunset: 'sunset',
  cyberpunk: 'cyberpunk',
  gold: 'dark-gold',
  matrix: 'forest',
  retro: 'cyberpunk',
  neon: 'cyberpunk'
};

const DFWS_PRESET_TO_LEGACY = {
  'iris-void': 'default',
  light: 'light',
  'deep-ocean': 'ocean',
  forest: 'forest',
  blood: 'blood',
  sunset: 'sunset',
  cyberpunk: 'cyberpunk',
  'dark-gold': 'gold'
};

function migrateLegacyThemeIfNeeded() {
  try {
    if (localStorage.getItem(DFWS_STORAGE_KEY)) return;
    const legacy = localStorage.getItem(LEGACY_THEME_STORAGE);
    if (!legacy || !LEGACY_TO_DFWS_PRESET[legacy]) return;

    const migrated = {
      preset: LEGACY_TO_DFWS_PRESET[legacy]
    };
    if (legacy === 'neon') {
      migrated.style = 'neon';
    }
    localStorage.setItem(DFWS_STORAGE_KEY, JSON.stringify(migrated));
  } catch {
    // Ignore storage access errors
  }
}

function syncLegacyMetaAndStorage(state) {
  if (!state) return;
  const meta = document.getElementById('meta-theme-color');
  if (meta && state.colors?.['--dfws-bg']) {
    meta.setAttribute('content', state.colors['--dfws-bg']);
  }
  try {
    const legacyName = state.style === 'neon'
      ? 'neon'
      : (DFWS_PRESET_TO_LEGACY[state.preset] || 'default');
    localStorage.setItem(LEGACY_THEME_STORAGE, legacyName);
  } catch {
    // Ignore storage access errors
  }
}

migrateLegacyThemeIfNeeded();

const initialState = DFWSEngine.init({
  appId: 'dfwatch',
  defaultStyle: 'liquid-glass',
  defaultPreset: 'iris-void',
  syncHubUrl: `${CDN_BASE}/sync-hub.html`
});

syncLegacyMetaAndStorage(initialState);

DFWSShell.init({
  appId: 'dfwatch',
  registryUrl: `${CDN_BASE}/apps-registry.json`
});

const mountEl = document.getElementById('dfwatch-dfws-appearance');
if (mountEl) {
  DFWSEngine.renderSettingsPanel(mountEl, {
    onToast: (message, type) => {
      if (typeof window.showToast === 'function') {
        window.showToast(message);
      } else {
        DFWSShell.toast(message, { type });
      }
    }
  });
}

// Wire App Switcher triggers (sidebar + profile actions + brand logo click/long-press)
function bindSwitcherTrigger(el) {
  if (!el) return;
  el.addEventListener('click', (e) => {
    e.preventDefault();
    DFWSShell.openAppSwitcher();
  });
}

bindSwitcherTrigger(document.getElementById('btn-dfwatch-switcher'));
bindSwitcherTrigger(document.getElementById('btn-dfwatch-switcher-mobile'));

const brandLogo = document.querySelector('#sidebar .brand-logo');
if (brandLogo) {
  let pressTimer = 0;
  brandLogo.title = 'Suite DFWApps (clic ou appui long)';
  brandLogo.addEventListener('pointerdown', () => {
    clearTimeout(pressTimer);
    pressTimer = setTimeout(() => DFWSShell.openAppSwitcher(), 420);
  });
  const clearPress = () => clearTimeout(pressTimer);
  brandLogo.addEventListener('pointerup', clearPress);
  brandLogo.addEventListener('pointercancel', clearPress);
  brandLogo.addEventListener('pointerleave', clearPress);
}

DFWSEngine.onChange((nextState) => {
  syncLegacyMetaAndStorage(nextState);
});

// Keep Liquid Glass synchronized when DFWatch navigates pages or opens native modals
document.addEventListener('click', (e) => {
  if (e.target.closest('.sidebar-btn, .nav-btn, .modal-overlay')) {
    requestAnimationFrame(() => DFWSEngine.refreshLiquidGlass());
  }
});
