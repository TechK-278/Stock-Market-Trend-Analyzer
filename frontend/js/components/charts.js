/**
 * AXIOM Chart Utilities
 * Theme-aware Chart.js helpers used across all pages
 */

export function getThemeColors() {
  const s = getComputedStyle(document.documentElement);
  const v = (k) => s.getPropertyValue(k).trim();
  return {
    accent:  v('--accent')  || '#00e5ff',
    accent2: v('--accent2') || '#0099ff',
    green:   v('--green')   || '#00e676',
    red:     v('--red')     || '#ff1744',
    gold:    v('--gold')    || '#ffd740',
    purple:  v('--purple')  || '#aa00ff',
    text:    v('--text')    || '#e8edf5',
    muted:   v('--muted')   || '#5a6478',
    bg2:     v('--bg2')     || '#0d1117',
    border:  v('--border')  || 'rgba(255,255,255,0.07)',
  };
}

export function baseChartOptions(overrides = {}) {
  const c = getThemeColors();
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 600, easing: 'easeInOutQuart' },
    plugins: {
      legend: {
        labels: {
          color: c.muted,
          font: { family: "'JetBrains Mono', monospace", size: 11 },
          boxWidth: 12, padding: 16,
        },
      },
      tooltip: {
        backgroundColor: c.bg2,
        borderColor: c.border,
        borderWidth: 1,
        titleColor: c.text,
        bodyColor: c.muted,
        titleFont: { family: "'Syne', sans-serif", weight: '700', size: 12 },
        bodyFont:  { family: "'JetBrains Mono', monospace", size: 11 },
        padding: 12,
        cornerRadius: 8,
      },
    },
    scales: {
      x: {
        grid:  { color: c.border, drawBorder: false },
        ticks: { color: c.muted, font: { family: "'JetBrains Mono', monospace", size: 10 }, maxTicksLimit: 8 },
      },
      y: {
        grid:  { color: c.border, drawBorder: false },
        ticks: { color: c.muted, font: { family: "'JetBrains Mono', monospace", size: 10 } },
      },
    },
    ...overrides,
  };
}

export function makeGradient(ctx, color, alpha1 = 0.3, alpha2 = 0) {
  const grad = ctx.createLinearGradient(0, 0, 0, ctx.canvas.height);
  grad.addColorStop(0, color.replace(')', `, ${alpha1})`).replace('rgb', 'rgba'));
  grad.addColorStop(1, color.replace(')', `, ${alpha2})`).replace('rgb', 'rgba'));
  return grad;
}

/** Destroy a chart safely before re-creating */
export function destroyChart(ref) {
  if (ref && ref.destroy) ref.destroy();
  return null;
}

/** Redraw all charts when theme toggles */
export function redrawnOnTheme(charts, drawFn) {
  document.addEventListener('axiom:theme', () => {
    charts.forEach(c => destroyChart(c));
    drawFn();
  });
}
