/**
 * AXIOM UI Components
 * Reusable DOM helpers used across all pages
 */

/* ── Toast notifications ─────────────────────────────────────────── */
export function toast(msg, type = 'info', duration = 3500) {
  let rack = document.getElementById('toast-rack');
  if (!rack) {
    rack = document.createElement('div');
    rack.id = 'toast-rack';
    rack.style.cssText = `
      position:fixed; bottom:24px; right:24px; z-index:9999;
      display:flex; flex-direction:column; gap:10px; pointer-events:none;
    `;
    document.body.appendChild(rack);
  }

  const colors = { info:'var(--accent)', success:'var(--green)', error:'var(--red)', warn:'var(--gold)' };
  const icons  = { info:'◈', success:'✓', error:'✕', warn:'⚠' };

  const el = document.createElement('div');
  el.style.cssText = `
    background:var(--bg2); border:1px solid ${colors[type]};
    border-left:3px solid ${colors[type]};
    padding:12px 16px; border-radius:8px;
    font-family:'JetBrains Mono',monospace; font-size:12px; color:var(--text);
    display:flex; align-items:center; gap:10px;
    pointer-events:all; cursor:pointer;
    transform:translateX(120%); transition:transform .3s cubic-bezier(.34,1.56,.64,1);
    max-width:320px; box-shadow:0 8px 32px rgba(0,0,0,0.4);
  `;
  el.innerHTML = `<span style="color:${colors[type]};font-size:14px">${icons[type]}</span><span>${msg}</span>`;
  rack.appendChild(el);

  requestAnimationFrame(() => { el.style.transform = 'translateX(0)'; });

  const remove = () => {
    el.style.transform = 'translateX(120%)';
    setTimeout(() => el.remove(), 300);
  };
  el.onclick = remove;
  setTimeout(remove, duration);
}

/* ── Loading skeleton ────────────────────────────────────────────── */
export function skeleton(rows = 3, height = 16) {
  return Array(rows).fill(0).map(() =>
    `<div style="height:${height}px;background:var(--bg3);border-radius:4px;
     animation:shimmer 1.5s infinite;margin-bottom:8px;
     background:linear-gradient(90deg,var(--bg3) 25%,var(--bg2) 50%,var(--bg3) 75%);
     background-size:200% 100%;animation:shimmer 1.5s infinite;"></div>`
  ).join('') + `<style>@keyframes shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}</style>`;
}

/* ── Spinner ─────────────────────────────────────────────────────── */
export function spinner(size = 20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none"
    style="animation:spin .8s linear infinite">
    <circle cx="12" cy="12" r="10" stroke="var(--border2)" stroke-width="2.5"/>
    <path d="M12 2a10 10 0 0 1 10 10" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round"/>
    <style>@keyframes spin{to{transform:rotate(360deg)}}</style>
  </svg>`;
}

/* ── Status pill ─────────────────────────────────────────────────── */
export function pill(label, color = 'var(--accent)') {
  return `<span style="
    display:inline-flex;align-items:center;gap:5px;
    padding:3px 10px;border-radius:100px;
    background:${color}18;border:1px solid ${color}44;
    color:${color};font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:600;
    letter-spacing:0.06em;text-transform:uppercase;
  "><span style="width:5px;height:5px;border-radius:50%;background:${color};
    box-shadow:0 0 6px ${color};animation:blink 2s ease-in-out infinite"></span>
    ${label}
    <style>@keyframes blink{0%,100%{opacity:1}50%{opacity:0.4}}</style>
  </span>`;
}

/* ── Signal badge (BUY/SELL/NEUTRAL) ─────────────────────────────── */
export function signalBadge(pred) {
  const map = {
    2: ['STRONG BUY',  'var(--green)'],
    1: ['BUY',         'var(--green)'],
    0: ['NEUTRAL',     'var(--gold)'],
    '-1': ['SELL',     'var(--red)'],
    '-2': ['STRONG SELL','var(--red)'],
  };
  const [label, color] = map[pred] || map[0];
  return pill(label, color);
}

/* ── KPI card ────────────────────────────────────────────────────── */
export function kpiCard({ label, value, sub, color = 'var(--accent)', icon = '' }) {
  return `
  <div class="kpi-card">
    <div class="kpi-icon" style="color:${color}">${icon}</div>
    <div class="kpi-label">${label}</div>
    <div class="kpi-value" style="color:${color}">${value}</div>
    ${sub ? `<div class="kpi-sub">${sub}</div>` : ''}
  </div>`;
}

/* ── Format helpers ──────────────────────────────────────────────── */
export const fmt = {
  price:  (n) => n == null ? '—' : `$${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
  pct:    (n) => n == null ? '—' : `${n > 0 ? '+' : ''}${Number(n * 100).toFixed(2)}%`,
  num:    (n) => n == null ? '—' : Number(n).toFixed(4),
  int:    (n) => n == null ? '—' : Number(n).toLocaleString(),
  date:   (s) => s ? new Date(s).toLocaleDateString('en-US', { month:'short', day:'numeric' }) : '—',
};
