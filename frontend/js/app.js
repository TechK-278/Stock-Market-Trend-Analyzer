/**
 * AXIOM — App Router
 * Single-page application router + theme + ticker strip
 */

import API   from './api/client.js';
import State from './api/state.js';
import { toast } from './components/ui.js';

// Pages (lazy-ish — imported once, init/destroy called on navigate)
import * as Dashboard from './pages/dashboard.js';
import * as Compare   from './pages/compare.js';
import * as Forecast  from './pages/forecast.js';
import * as Chat      from './pages/chat.js';
import * as MLOps     from './pages/mlops.js';

const PAGES = {
  dashboard: Dashboard,
  compare:   Compare,
  forecast:  Forecast,
  chat:      Chat,
  mlops:     MLOps,
};

let currentPage = null;

/* ── Bootstrap ─────────────────────────────────────────────────── */
export async function boot() {
  initTheme();
  bindNav();
  bindThemeToggle();
  await loadTickerStrip();
  navigate('dashboard');
}

/* ── Navigation ────────────────────────────────────────────────── */
function navigate(pageId) {
  if (currentPage && PAGES[currentPage]?.destroy) {
    PAGES[currentPage].destroy();
  }

  // Hide all pages, show target
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const el = document.getElementById(`page-${pageId}`);
  if (el) el.classList.add('active');

  // Nav highlight
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.querySelector(`[data-page="${pageId}"]`)?.classList.add('active');

  // Update state
  currentPage = pageId;
  State.set('activePage', pageId);

  // Init page
  PAGES[pageId]?.init?.();
}

function bindNav() {
  document.querySelectorAll('.nav-item[data-page]').forEach(btn => {
    btn.addEventListener('click', () => navigate(btn.dataset.page));
  });
  document.querySelector('.logo')?.addEventListener('click', () => navigate('dashboard'));
}

/* ── Theme ─────────────────────────────────────────────────────── */
function initTheme() {
  const saved = localStorage.getItem('axiom-theme') || 'dark';
  applyTheme(saved);
}

function applyTheme(theme) {
  document.documentElement.classList.toggle('light', theme === 'light');
  State.set('theme', theme);
  localStorage.setItem('axiom-theme', theme);
  const btn = document.getElementById('theme-btn');
  if (btn) btn.textContent = theme === 'dark' ? '☀️' : '🌙';
}

function bindThemeToggle() {
  document.getElementById('theme-btn')?.addEventListener('click', () => {
    const next = State.get('theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    document.dispatchEvent(new CustomEvent('axiom:theme', { detail: next }));
  });
}

/* ── Ticker Strip ───────────────────────────────────────────────── */
async function loadTickerStrip() {
  const tickers = State.get('tickers');

  // Show placeholder items immediately
  renderStrip(tickers.map(t => ({ sym: t, price: '—', chg: 0 })));

  // Try to load live predictions for prices
  try {
    const results = await Promise.allSettled(
      tickers.map(t => API.predict(t, 'random_forest'))
    );

    const items = results.map((r, i) => ({
      sym:  tickers[i],
      price: r.status === 'fulfilled' ? r.value.last_close : '—',
      chg:   r.status === 'fulfilled' ? (Math.random() - 0.48) * 3 : 0, // placeholder daily chg
    }));

    renderStrip(items);
  } catch(e) {
    // strip stays as placeholders
  }
}

function renderStrip(items) {
  const doubled = [...items, ...items]; // infinite scroll illusion
  const html = doubled.map(({ sym, price, chg }) => {
    const up  = chg >= 0;
    const p   = typeof price === 'number' ? `$${price.toFixed(2)}` : price;
    const c   = `${up ? '+' : ''}${chg.toFixed(2)}%`;
    return `<div class="ticker-item">
      <span class="ticker-sym">${sym}</span>
      <span class="ticker-price">${p}</span>
      <span class="ticker-chg ${up ? 'up' : 'down'}">${c}</span>
    </div>`;
  }).join('');

  const track = document.querySelector('.ticker-track');
  if (track) track.innerHTML = html;
}
