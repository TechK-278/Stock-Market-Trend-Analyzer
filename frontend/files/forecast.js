/**
 * AXIOM — Forecast Page
 * Prophet forecast via POST /forecast
 */

import API   from '../api/client.js';
import State from '../api/state.js';
import { baseChartOptions, getThemeColors, destroyChart } from '../components/charts.js';
import { toast, spinner, fmt } from '../components/ui.js';

let charts = { forecast: null };

export async function init() {
  renderShell();
  bindEvents();
  await loadForecast();
}

export function destroy() {
  Object.values(charts).forEach(c => destroyChart(c));
}

function renderShell() {
  const tickers = State.get('tickers');
  const cur     = State.get('selectedTicker');
  document.getElementById('page-forecast').innerHTML = `
    <div class="section-header">
      <div>
        <div class="section-title">Price Forecast</div>
        <div class="section-sub">Prophet model — business day predictions with confidence bands</div>
      </div>
      <div style="display:flex;gap:10px;align-items:center">
        <select id="fc-ticker" class="input" style="width:120px">
          ${tickers.map(t=>`<option value="${t}" ${t===cur?'selected':''}>${t}</option>`).join('')}
        </select>
        <select id="fc-days" class="input" style="width:100px">
          <option value="7">7 days</option>
          <option value="14">14 days</option>
          <option value="30" selected>30 days</option>
          <option value="60">60 days</option>
          <option value="90">90 days</option>
        </select>
        <button class="btn btn-primary btn-sm" id="fc-run">▶ Forecast</button>
      </div>
    </div>

    <!-- KPIs -->
    <div class="kpi-grid" id="fc-kpis" style="margin-bottom:20px">
      <div class="kpi-card" id="fc-kpi-high"><div class="kpi-label">30d High (predicted)</div><div class="kpi-value">—</div></div>
      <div class="kpi-card" id="fc-kpi-low"><div class="kpi-label">30d Low (predicted)</div><div class="kpi-value">—</div></div>
      <div class="kpi-card" id="fc-kpi-end"><div class="kpi-label">End Price (predicted)</div><div class="kpi-value">—</div></div>
      <div class="kpi-card" id="fc-kpi-chg"><div class="kpi-label">Expected Change</div><div class="kpi-value">—</div></div>
    </div>

    <!-- Main forecast chart -->
    <div class="card" style="margin-bottom:16px">
      <div class="card-title">◈ Prophet Forecast with Confidence Intervals</div>
      <div id="fc-loading" style="text-align:center;padding:40px;color:var(--muted)"></div>
      <div class="chart-wrap" style="height:320px"><canvas id="chart-forecast"></canvas></div>
    </div>

    <!-- Forecast table -->
    <div class="card">
      <div class="card-title">◈ Forecast Table</div>
      <div class="table-wrap" id="fc-table"></div>
    </div>
  `;
}

async function loadForecast() {
  const ticker = document.getElementById('fc-ticker')?.value || State.get('selectedTicker');
  const days   = parseInt(document.getElementById('fc-days')?.value || 30);
  const loadEl = document.getElementById('fc-loading');
  if (loadEl) loadEl.innerHTML = spinner(24) + ' Running Prophet...';

  try {
    const data = await API.forecast(ticker, days);
    if (loadEl) loadEl.innerHTML = '';

    const f = data.forecast;
    if (!f || !f.length) { toast('No forecast data returned', 'warn'); return; }

    // KPIs
    const prices = f.map(d => d.predicted);
    const high   = Math.max(...prices);
    const low    = Math.min(...prices);
    const end    = prices[prices.length - 1];
    const start  = prices[0];
    const chg    = (end - start) / start;

    const hEl = document.getElementById('fc-kpi-high');
    const lEl = document.getElementById('fc-kpi-low');
    const eEl = document.getElementById('fc-kpi-end');
    const cEl = document.getElementById('fc-kpi-chg');
    if (hEl) hEl.innerHTML = `<div class="kpi-label">Forecast High</div><div class="kpi-value" style="color:var(--green)">${fmt.price(high)}</div>`;
    if (lEl) lEl.innerHTML = `<div class="kpi-label">Forecast Low</div><div class="kpi-value" style="color:var(--red)">${fmt.price(low)}</div>`;
    if (eEl) eEl.innerHTML = `<div class="kpi-label">End Price (day ${days})</div><div class="kpi-value" style="color:var(--accent)">${fmt.price(end)}</div>`;
    if (cEl) cEl.innerHTML = `<div class="kpi-label">Expected Change</div><div class="kpi-value" style="color:${chg>=0?'var(--green)':'var(--red)'}">${fmt.pct(chg)}</div>`;

    drawForecastChart(f, ticker);
    renderForecastTable(f);

  } catch(e) {
    if (loadEl) loadEl.innerHTML = '';
    toast(`Forecast failed: ${e.message}`, 'error');
  }
}

function drawForecastChart(forecast, ticker) {
  charts.forecast = destroyChart(charts.forecast);
  const canvas = document.getElementById('chart-forecast');
  if (!canvas) return;
  const c   = getThemeColors();
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 320);
  grad.addColorStop(0, `${c.accent}33`);
  grad.addColorStop(1, `${c.accent}00`);

  const bandGrad = ctx.createLinearGradient(0, 0, 0, 320);
  bandGrad.addColorStop(0, `${c.purple}22`);
  bandGrad.addColorStop(1, `${c.purple}05`);

  charts.forecast = new Chart(ctx, {
    type: 'line',
    data: {
      labels: forecast.map(d => fmt.date(d.date)),
      datasets: [
        {
          label: `${ticker} Forecast`,
          data:  forecast.map(d => d.predicted),
          borderColor: c.accent, borderWidth: 2.5,
          backgroundColor: grad, fill: true,
          tension: 0.4, pointRadius: 2, pointHoverRadius: 6,
          pointBackgroundColor: c.accent,
        },
        {
          label: 'Upper Bound',
          data:  forecast.map(d => d.upper),
          borderColor: `${c.green}88`, borderWidth: 1, borderDash: [6, 3],
          fill: false, tension: 0.4, pointRadius: 0,
        },
        {
          label: 'Lower Bound',
          data:  forecast.map(d => d.lower),
          borderColor: `${c.red}88`, borderWidth: 1, borderDash: [6, 3],
          backgroundColor: bandGrad, fill: '-1',
          tension: 0.4, pointRadius: 0,
        },
      ],
    },
    options: baseChartOptions(),
  });
}

function renderForecastTable(forecast) {
  const el = document.getElementById('fc-table');
  if (!el) return;
  const c = getThemeColors();
  el.innerHTML = `<table>
    <thead><tr><th>Date</th><th>Predicted</th><th>Upper</th><th>Lower</th><th>Range</th></tr></thead>
    <tbody>
      ${forecast.map((d, i) => {
        const range = d.upper - d.lower;
        const prev  = i > 0 ? forecast[i-1].predicted : d.predicted;
        const up    = d.predicted >= prev;
        return `<tr>
          <td style="color:var(--muted)">${fmt.date(d.date)}</td>
          <td style="color:${up?'var(--green)':'var(--red)'};font-weight:600">${fmt.price(d.predicted)}</td>
          <td style="color:var(--green)">${fmt.price(d.upper)}</td>
          <td style="color:var(--red)">${fmt.price(d.lower)}</td>
          <td style="color:var(--muted)">±${fmt.price(range/2)}</td>
        </tr>`;
      }).join('')}
    </tbody>
  </table>`;
}

function bindEvents() {
  document.getElementById('page-forecast')?.addEventListener('click', (e) => {
    if (e.target.id === 'fc-run') loadForecast();
  });
  document.getElementById('page-forecast')?.addEventListener('change', (e) => {
    if (e.target.id === 'fc-ticker') {
      State.set('selectedTicker', e.target.value);
    }
  });
  document.addEventListener('axiom:theme', () => {
    charts.forecast = destroyChart(charts.forecast);
    loadForecast();
  });
}
