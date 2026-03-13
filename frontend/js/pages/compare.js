/**
 * AXIOM — Compare Page
 * Multi-stock comparison via POST /compare
 */

import API   from '../api/client.js';
import State from '../api/state.js';
import { baseChartOptions, getThemeColors, destroyChart } from '../components/charts.js';
import { toast, skeleton, spinner, fmt, signalBadge } from '../components/ui.js';

let charts = { bar: null, radar: null };
let selected = ['AAPL', 'MSFT', 'NVDA'];

export async function init() {
  renderShell();
  bindEvents();
  await runCompare();
}

export function destroy() {
  Object.values(charts).forEach(c => destroyChart(c));
}

function renderShell() {
  document.getElementById('page-compare').innerHTML = `
    <div class="section-header">
      <div>
        <div class="section-title">Stock Comparison</div>
        <div class="section-sub">Live multi-ticker comparison from API</div>
      </div>
      <button class="btn btn-primary btn-sm" id="cmp-run">▶ Compare</button>
    </div>

    <!-- Ticker chips -->
    <div class="ticker-select-row" id="cmp-chips">
      ${State.get('tickers').map(t => `
        <button class="ticker-chip ${selected.includes(t)?'active':''}" data-ticker="${t}">${t}</button>
      `).join('')}
    </div>

    <!-- Metric cards -->
    <div class="kpi-grid" id="cmp-cards" style="margin-bottom:20px">${skeleton(1, 80)}</div>

    <!-- Charts -->
    <div class="grid-2" style="margin-bottom:16px">
      <div class="card">
        <div class="card-title">◈ RSI Comparison</div>
        <div class="chart-wrap" style="height:200px"><canvas id="chart-cmp-rsi"></canvas></div>
      </div>
      <div class="card">
        <div class="card-title">◈ Volatility vs Return</div>
        <div class="chart-wrap" style="height:200px"><canvas id="chart-cmp-vol"></canvas></div>
      </div>
    </div>

    <!-- Table -->
    <div class="card">
      <div class="card-title">◈ Fundamentals Table</div>
      <div class="table-wrap" id="cmp-table">${skeleton(4, 36)}</div>
    </div>
  `;
}

async function runCompare() {
  if (selected.length < 2) { toast('Select at least 2 tickers', 'warn'); return; }

  const cardsEl = document.getElementById('cmp-cards');
  const tableEl = document.getElementById('cmp-table');
  cardsEl.innerHTML = spinner(18) + ' Comparing...';

  try {
    const data = await API.compare(selected);
    const cmp  = data.comparison;

    // ── Metric cards
    const tickers = Object.keys(cmp);
    const c = getThemeColors();
    const palette = [c.accent, c.green, c.purple, c.gold, c.red, c.accent2];

    cardsEl.innerHTML = tickers.map((t, i) => {
      const d = cmp[t];
      const clr = palette[i % palette.length];
      return `<div class="kpi-card">
        <div class="kpi-label" style="color:${clr}">${t}</div>
        <div class="kpi-value" style="color:${clr};font-size:22px">${fmt.price(d.last_close)}</div>
        <div class="kpi-sub" style="color:${d.daily_return>=0?'var(--green)':'var(--red)'}">
          ${fmt.pct(d.daily_return)} today
        </div>
        <div style="margin-top:8px;font-size:11px;color:var(--muted)">
          RSI ${Number(d.rsi_14).toFixed(1)} · ${d.rsi_signal}
        </div>
      </div>`;
    }).join('');

    // ── Charts
    drawRsiChart(cmp, palette);
    drawVolChart(cmp, palette);

    // ── Table
    tableEl.innerHTML = `<table>
      <thead><tr>
        <th>Ticker</th><th>Price</th><th>Daily Return</th>
        <th>RSI</th><th>Signal</th><th>MACD</th><th>Volatility 20d</th>
      </tr></thead>
      <tbody>
        ${tickers.map(t => {
          const d = cmp[t];
          return `<tr>
            <td><strong>${t}</strong></td>
            <td>${fmt.price(d.last_close)}</td>
            <td style="color:${d.daily_return>=0?'var(--green)':'var(--red)'}">${fmt.pct(d.daily_return)}</td>
            <td style="color:${d.rsi_14>70?'var(--red)':d.rsi_14<30?'var(--green)':'var(--gold)'}">${Number(d.rsi_14).toFixed(1)}</td>
            <td>${d.rsi_signal}</td>
            <td style="color:${d.macd>=0?'var(--green)':'var(--red)'}">${Number(d.macd).toFixed(4)}</td>
            <td>${Number(d.volatility_20*100).toFixed(2)}%</td>
          </tr>`;
        }).join('')}
      </tbody>
    </table>`;

  } catch(e) {
    toast(`Compare failed: ${e.message}`, 'error');
    cardsEl.innerHTML = `<div style="color:var(--red);padding:20px">${e.message}</div>`;
  }
}

function drawRsiChart(cmp, palette) {
  charts.bar = destroyChart(charts.bar);
  const canvas = document.getElementById('chart-cmp-rsi');
  if (!canvas) return;
  const tickers = Object.keys(cmp);
  charts.bar = new Chart(canvas.getContext('2d'), {
    type: 'bar',
    data: {
      labels: tickers,
      datasets: [{
        label: 'RSI (14)',
        data: tickers.map(t => cmp[t].rsi_14),
        backgroundColor: tickers.map((_, i) => `${palette[i % palette.length]}99`),
        borderColor: palette,
        borderWidth: 1, borderRadius: 6,
      }],
    },
    options: {
      ...baseChartOptions(),
      plugins: { ...baseChartOptions().plugins, legend: { display: false } },
      scales: {
        ...baseChartOptions().scales,
        y: { ...baseChartOptions().scales.y, min: 0, max: 100,
          grid: { color: 'rgba(255,255,255,0.05)' } },
      },
    },
  });
}

function drawVolChart(cmp, palette) {
  charts.radar = destroyChart(charts.radar);
  const canvas = document.getElementById('chart-cmp-vol');
  if (!canvas) return;
  const tickers = Object.keys(cmp);
  const c = getThemeColors();
  charts.radar = new Chart(canvas.getContext('2d'), {
    type: 'bar',
    data: {
      labels: tickers,
      datasets: [
        {
          label: 'Volatility 20d (%)',
          data: tickers.map(t => (cmp[t].volatility_20 * 100).toFixed(2)),
          backgroundColor: `${c.purple}66`, borderColor: c.purple,
          borderWidth: 1, borderRadius: 6,
          yAxisID: 'y',
        },
        {
          label: 'Daily Return (%)',
          data: tickers.map(t => (cmp[t].daily_return * 100).toFixed(3)),
          backgroundColor: tickers.map(t => cmp[t].daily_return >= 0 ? `${c.green}66` : `${c.red}66`),
          borderColor: tickers.map(t => cmp[t].daily_return >= 0 ? c.green : c.red),
          borderWidth: 1, borderRadius: 6, type: 'bar',
          yAxisID: 'y2',
        },
      ],
    },
    options: {
      ...baseChartOptions(),
      scales: {
        x: baseChartOptions().scales.x,
        y:  { ...baseChartOptions().scales.y, position: 'left',  title: { display: true, text: 'Vol %', color: c.muted } },
        y2: { ...baseChartOptions().scales.y, position: 'right', title: { display: true, text: 'Return %', color: c.muted }, grid: { display: false } },
      },
    },
  });
}

function bindEvents() {
  document.getElementById('page-compare').addEventListener('click', (e) => {
    if (e.target.classList.contains('ticker-chip')) {
      const t = e.target.dataset.ticker;
      if (selected.includes(t)) {
        if (selected.length <= 2) { toast('Minimum 2 tickers', 'warn'); return; }
        selected = selected.filter(x => x !== t);
      } else {
        if (selected.length >= 6) { toast('Maximum 6 tickers', 'warn'); return; }
        selected.push(t);
      }
      e.target.classList.toggle('active');
    }
    if (e.target.id === 'cmp-run') runCompare();
  });

  document.addEventListener('axiom:theme', () => {
    Object.values(charts).forEach(c => destroyChart(c));
    runCompare();
  });
}
