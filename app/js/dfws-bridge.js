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

// Register native DFWatch surfaces for optical SVG Liquid Glass refraction
DFWSEngine.registerGlassTargets([
  { selector: '#bottom-nav', kind: 'bar', depth: 11, strength: 58, chromaticAberration: 3, blur: 2.5, saturate: 1.78, brightness: 1.06 },
  { selector: '#sidebar', kind: 'topbar', depth: 12, strength: 52, chromaticAberration: 2, blur: 3, saturate: 1.76, brightness: 1.05 },
  { selector: '.modal-overlay:not(.hidden) .modal-content', kind: 'modal', depth: 14, strength: 66, chromaticAberration: 3, blur: 3.5, saturate: 1.8, brightness: 1.05 }
]);

// Attach sliding & drag-to-scrub glass pill on DFWatch's mobile bottom navigation & tabs
const bottomNavEl = document.getElementById('bottom-nav');
if (bottomNavEl) {
  DFWSShell.attachSlidingPill(bottomNavEl, {
    itemSelector: '.nav-btn',
    activeClass: 'active',
    pillClass: 'dfws-nav-pill'
  });
}
document.querySelectorAll('.tab-bar').forEach((bar) => {
  DFWSShell.attachSlidingPill(bar, {
    itemSelector: '.tab',
    activeClass: 'active',
    pillClass: 'dfws-sliding-pill'
  });
});
const searchTabsEl = document.querySelector('.search-tabs');
if (searchTabsEl) {
  DFWSShell.attachSlidingPill(searchTabsEl, {
    itemSelector: '.search-tab',
    activeClass: 'active',
    pillClass: 'dfws-sliding-pill'
  });
}
const achFiltersEl = document.getElementById('achievements-filters');
if (achFiltersEl) {
  DFWSShell.attachSlidingPill(achFiltersEl, {
    itemSelector: '.ach-filter-btn',
    activeClass: 'active',
    pillClass: 'dfws-sliding-pill'
  });
}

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

// Sync real DFWatch stats to Android Home-Screen Widget & Nothing Glyph Toy
function syncDFWatchWidget() {
  try {
    const plugin = window.Capacitor?.Plugins?.DFWWidget;
    if (!plugin?.updateWidget) return;
    const xpEl = document.querySelector('[data-dfw-xp], .xp-badge, #profile-xp');
    const rankEl = document.querySelector('[data-dfw-rank], .rank-badge, #profile-rank');
    const hoursEl = document.querySelector('[data-dfw-hours], #stat-watch-hours');
    const seriesEl = document.querySelector('[data-dfw-series], #stat-completed-series');
    const moviesEl = document.querySelector('[data-dfw-movies], #stat-completed-movies');
    const watchHours = hoursEl?.textContent?.trim() || (localStorage.getItem('dfwatch_total_hours') ? `${localStorage.getItem('dfwatch_total_hours')}h` : '0h');
    const completedSeries = seriesEl?.textContent?.trim() || localStorage.getItem('dfwatch_completed_series') || '0';
    const completedMovies = moviesEl?.textContent?.trim() || localStorage.getItem('dfwatch_completed_movies') || '0';
    const rank = rankEl?.textContent?.trim() || localStorage.getItem('dfwatch_rank') || (xpEl?.textContent?.trim() || 'Spectateur');
    const nextTitle = localStorage.getItem('dfwatch_next_title') || 'Touchez pour ouvrir DFWatch';
    plugin.updateWidget({
      watchHours,
      completedSeries,
      completedMovies,
      rank,
      rankShort: rank.slice(0, 5).toUpperCase(),
      nextTitle
    }).catch(() => {});
  } catch (_) {}
}
window.addEventListener('load', () => setTimeout(syncDFWatchWidget, 1500));
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') syncDFWatchWidget();
});
