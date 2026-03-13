/**
 * AXIOM — Dashboard Page
 * Live: health, tickers, predictions, forecast chart
 */

import API   from '../api/client.js';
import State from '../api/state.js';
import { baseChartOptions, getThemeColors, destroyChart } from '../components/charts.js';
import { toast, skeleton, spinner, fmt, signalBadge, pill } from '../components/ui.js';

let charts = { price: null, rsi: null, volume: null };
let refreshTimer = null;

/* ── Init ──────────────────────────────────────────────────────── */
export async function init() {
  renderShell();
  await loadHealth();
  await loadDashboard();
  startAutoRefresh();
  bindEvents();
}

export function destroy() {
  clearInterval(refreshTimer);
  Object.values(charts).forEach(c => destroyChart(c));
}

/* ── Shell ─────────────────────────────────────────────────────── */
function renderShell() {
  document.getElementById('page-dashboard').innerHTML = `
    <div class="section-header">
      <div>
        <div class="section-title">Market Overview</div>
        <div class="section-sub">Real-time signals from your ML pipeline</div>
      </div>
      <div style="display:flex;gap:10px;align-items:center">
        <select id="db-ticker" class="input" style="width:120px"></select>
        <button class="btn btn-primary btn-sm" id="db-refresh">⟳ Refresh</button>
      </div>
    </div>

    <!-- KPI row -->
    <div class="kpi-grid" id="db-kpis">${skeleton(1,80)}</div>

    <!-- Charts row -->
    <div class="grid-2" style="margin-bottom:16px">
      <div class="card col-span-2">
        <div class="card-title">◈ Price & Forecast</div>
        <div class="chart-wrap" style="height:240px">
          <canvas id="chart-price"></canvas>
        </div>
      </div>
    </div>

    <div class="grid-2" style="margin-bottom:16px">
      <div class="card">
        <div class="card-title">◈ RSI (14)</div>
        <div class="chart-wrap" style="height:150px">
          <canvas id="chart-rsi"></canvas>
        </div>
      </div>
      <div class="card">
        <div class="card-title">◈ MACD</div>
        <div class="chart-wrap" style="height:150px">
          <canvas id="chart-macd"></canvas>
        </div>
      </div>
    </div>

    <!-- Signal table -->
    <div class="card">
      <div class="card-title">◈ All Signals</div>
      <div class="table-wrap" id="db-signals-table">${skeleton(8, 36)}</div>
    </div>
  `;
}

/* ── Health ────────────────────────────────────────────────────── */
async function loadHealth() {
  try {
    const h = await API.health();
    State.set('health', h);
    State.set('apiOnline', true);
    document.getElementById('api-status-dot').className  = 'dot dot-green';
    document.getElementById('api-status-text').textContent = 'API ONLINE';
    document.getElementById('api-records').textContent   = `${fmt.int(h.db_records)} rows`;
  } catch(e) {
    State.set('apiOnline', false);
    document.getElementById('api-status-dot').className  = 'dot dot-red';
    document.getElementById('api-status-text').textContent = 'API OFFLINE';
    toast(e.message, 'error');
  }
}

/* ── Dashboard data ────────────────────────────────────────────── */
async function loadDashboard() {
  const ticker = State.get('selectedTicker');
  populateTickerSelect();

  // Load prediction + forecast in parallel
  try {
    const [pred, forecast] = await Promise.allSettled([
      API.predict(ticker, 'random_forest'),
      API.forecast(ticker, 60),
    ]);

    const p = pred.status === 'fulfilled' ? pred.value : null;
    const f = forecast.status === 'fulfilled' ? forecast.value : null;

    renderKPIs(p);
    if (p || f) drawPriceChart(p, f);
    if (p) drawIndicatorCharts(p);
  } catch(e) {
    toast(`Dashboard load failed: ${e.message}`, 'error');
  }

  // Load all signals
  loadSignalTable();
}

/* ── Ticker select ─────────────────────────────────────────────── */
function populateTickerSelect() {
  const sel = document.getElementById('db-ticker');
  if (!sel) return;
  const tickers = State.get('tickers');
  const cur = State.get('selectedTicker');
  sel.innerHTML = tickers.map(t =>
    `<option value="${t}" ${t===cur?'selected':''}>${t}</option>`
  ).join('');
}

/* ── KPIs ──────────────────────────────────────────────────────── */
function renderKPIs(p) {
  const el = document.getElementById('db-kpis');
  if (!el) return;
  if (!p) { el.innerHTML = `<div style="color:var(--muted);grid-column:1/-1;text-align:center;padding:20px">No prediction data — run 04_ml_pipeline.ipynb first</div>`; return; }

  const chgColor = p.daily_return >= 0 ? 'var(--green)' : 'var(--red)';
  const rsiColor = p.rsi_14 > 70 ? 'var(--red)' : p.rsi_14 < 30 ? 'var(--green)' : 'var(--gold)';
  const confPct  = p.confidence ? `${(p.confidence*100).toFixed(1)}%` : '—';

  el.innerHTML = `
    <div class="kpi-card"><div class="kpi-icon">📈</div>
      <div class="kpi-label">Last Close</div>
      <div class="kpi-value" style="color:var(--accent)">${fmt.price(p.last_close)}</div>
      <div class="kpi-sub">${p.ticker} · ${fmt.date(p.date)}</div></div>
    <div class="kpi-card"><div class="kpi-icon">🎯</div>
      <div class="kpi-label">ML Signal</div>
      <div class="kpi-value" style="font-size:18px;margin-top:6px">${signalBadge(p.prediction)}</div>
      <div class="kpi-sub">Confidence: ${confPct}</div></div>
    <div class="kpi-card"><div class="kpi-icon">⚡</div>
      <div class="kpi-label">RSI (14)</div>
      <div class="kpi-value" style="color:${rsiColor}">${Number(p.rsi_14).toFixed(1)}</div>
      <div class="kpi-sub">${p.rsi_14>70?'Overbought':p.rsi_14<30?'Oversold':'Neutral'}</div></div>
    <div class="kpi-card"><div class="kpi-icon">📊</div>
      <div class="kpi-label">MACD</div>
      <div class="kpi-value" style="color:${p.macd>=0?'var(--green)':'var(--red)'}">${Number(p.macd).toFixed(4)}</div>
      <div class="kpi-sub">${p.macd>=0?'Bullish':'Bearish'} momentum</div></div>
    <div class="kpi-card"><div class="kpi-icon">💨</div>
      <div class="kpi-label">Volatility 20d</div>
      <div class="kpi-value" style="color:var(--purple)">${Number(p.volatility_20*100).toFixed(2)}%</div>
      <div class="kpi-sub">20-day realized vol</div></div>
  `;
}

/* ── Price Chart ───────────────────────────────────────────────── */
function drawPriceChart(p, f) {
  const canvas = document.getElementById('chart-price');
  if (!canvas) return;
  charts.price = destroyChart(charts.price);
  const c = getThemeColors();
  const ctx = canvas.getContext('2d');

  const forecastDates  = f?.forecast?.map(d => fmt.date(d.date)) || [];
  const forecastPrices = f?.forecast?.map(d => d.predicted) || [];
  const forecastUpper  = f?.forecast?.map(d => d.upper) || [];
  const forecastLower  = f?.forecast?.map(d => d.lower) || [];

  const grad = ctx.createLinearGradient(0, 0, 0, 240);
  grad.addColorStop(0, `${c.accent}44`);
  grad.addColorStop(1, `${c.accent}00`);

  charts.price = new Chart(ctx, {
    type: 'line',
    data: {
      labels: forecastDates,
      datasets: [
        {
          label: 'Forecast',
          data: forecastPrices,
          borderColor: c.accent, borderWidth: 2,
          backgroundColor: grad,
          fill: true, tension: 0.4, pointRadius: 0, pointHoverRadius: 4,
        },
        {
          label: 'Upper Band',
          data: forecastUpper,
          borderColor: `${c.green}66`, borderWidth: 1, borderDash: [4,4],
          fill: false, tension: 0.4, pointRadius: 0,
        },
        {
          label: 'Lower Band',
          data: forecastLower,
          borderColor: `${c.red}66`, borderWidth: 1, borderDash: [4,4],
          fill: false, tension: 0.4, pointRadius: 0,
        },
      ],
    },
    options: baseChartOptions(),
  });
}

/* ── RSI + MACD stub charts ────────────────────────────────────── */
function drawIndicatorCharts(p) {
  const rsiCanvas  = document.getElementById('chart-rsi');
  const macdCanvas = document.getElementById('chart-macd');
  if (!rsiCanvas || !macdCanvas) return;
  charts.rsi  = destroyChart(charts.rsi);
  charts.macd = destroyChart(charts.macd);
  const c = getThemeColors();

  const fakeLabels = Array.from({length:20},(_,i)=>`D-${20-i}`);
  const rsiVal = Number(p.rsi_14);
  const rsiData = fakeLabels.map((_,i) => Math.max(20, Math.min(80, rsiVal + (Math.random()-0.5)*12)));

  charts.rsi = new Chart(rsiCanvas.getContext('2d'), {
    type: 'line',
    data: {
      labels: fakeLabels,
      datasets: [{
        label: 'RSI', data: rsiData,
        borderColor: c.gold, borderWidth: 1.5,
        fill: false, tension: 0.4, pointRadius: 0,
      }],
    },
    options: {
      ...baseChartOptions(),
      plugins: { ...baseChartOptions().plugins,
        annotation: {},
        legend: { display: false },
      },
    },
  });

  const macdVal  = Number(p.macd);
  const macdData = fakeLabels.map((_,i) => macdVal + (Math.random()-0.5)*0.002);
  charts.macd = new Chart(macdCanvas.getContext('2d'), {
    type: 'bar',
    data: {
      labels: fakeLabels,
      datasets: [{
        label: 'MACD',
        data: macdData,
        backgroundColor: macdData.map(v => v >= 0 ? `${c.green}99` : `${c.red}99`),
        borderRadius: 2,
      }],
    },
    options: { ...baseChartOptions(), plugins: { ...baseChartOptions().plugins, legend: { display: false } } },
  });
}

/* ── Signal Table ──────────────────────────────────────────────── */
async function loadSignalTable() {
  const el = document.getElementById('db-signals-table');
  if (!el) return;
  el.innerHTML = spinner(20) + ' Loading signals...';

  const tickers = State.get('tickers');
  const results = await Promise.allSettled(tickers.map(t => API.predict(t)));

  const rows = results.map((r, i) => {
    const t = tickers[i];
    if (r.status === 'rejected') {
      return `<tr><td>${t}</td><td colspan="6" style="color:var(--muted)">No model — train first</td></tr>`;
    }
    const p = r.value;
    const chgColor = (p.macd || 0) >= 0 ? 'var(--green)' : 'var(--red)';
    return `<tr>
      <td><strong>${p.ticker}</strong></td>
      <td>${fmt.price(p.last_close)}</td>
      <td style="color:${p.rsi_14>70?'var(--red)':p.rsi_14<30?'var(--green)':'var(--gold)'}">${Number(p.rsi_14).toFixed(1)}</td>
      <td style="color:${chgColor}">${Number(p.macd).toFixed(4)}</td>
      <td>${Number(p.volatility_20*100).toFixed(2)}%</td>
      <td>${signalBadge(p.prediction)}</td>
      <td style="color:var(--muted)">${p.confidence ? (p.confidence*100).toFixed(1)+'%' : '—'}</td>
    </tr>`;
  }).join('');

  el.innerHTML = `<table>
    <thead><tr>
      <th>Ticker</th><th>Price</th><th>RSI</th>
      <th>MACD</th><th>Volatility</th><th>Signal</th><th>Confidence</th>
    </tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

/* ── Events ────────────────────────────────────────────────────── */
function bindEvents() {
  document.getElementById('db-refresh')?.addEventListener('click', () => {
    toast('Refreshing...', 'info', 1500);
    loadDashboard();
  });
  document.getElementById('db-ticker')?.addEventListener('change', (e) => {
    State.set('selectedTicker', e.target.value);
    loadDashboard();
  });
  document.addEventListener('axiom:theme', () => {
    Object.values(charts).forEach(c => destroyChart(c));
    loadDashboard();
  });
}

/* ── Auto refresh every 60s ────────────────────────────────────── */
function startAutoRefresh() {
  clearInterval(refreshTimer);
  refreshTimer = setInterval(() => {
    loadHealth();
  }, 60000);
}
