/**
 * AXIOM — MLOps Page
 * Service health, model registry, monitoring status
 */

import API   from '../api/client.js';
import State from '../api/state.js';
import { baseChartOptions, getThemeColors, destroyChart } from '../components/charts.js';
import { toast, spinner, fmt, pill } from '../components/ui.js';

let charts = { accuracy: null };

export async function init() {
  renderShell();
  await loadAll();
  bindEvents();
}

export function destroy() {
  Object.values(charts).forEach(c => destroyChart(c));
}

function renderShell() {
  document.getElementById('page-mlops').innerHTML = `
    <div class="section-header">
      <div>
        <div class="section-title">MLOps Infrastructure</div>
        <div class="section-sub">Services · Model Registry · Monitoring · Airflow</div>
      </div>
      <button class="btn btn-primary btn-sm" id="mlops-refresh">⟳ Refresh</button>
    </div>

    <!-- Service cards -->
    <div class="grid-4" style="margin-bottom:20px" id="mlops-services">
      ${['FastAPI :8000','MLflow :5000','Airflow :8080','Ollama :11434'].map(s => `
        <div class="kpi-card">
          <div class="kpi-label">${s}</div>
          <div class="kpi-value" style="font-size:14px;margin-top:8px">${spinner(16)} Checking...</div>
        </div>`).join('')}
    </div>

    <div class="grid-2" style="margin-bottom:16px">
      <!-- Model registry -->
      <div class="card">
        <div class="card-title">◈ Model Registry</div>
        <div id="mlops-models">${spinner(18)} Loading...</div>
      </div>

      <!-- API endpoints -->
      <div class="card">
        <div class="card-title">◈ API Endpoints</div>
        <div id="mlops-endpoints"></div>
      </div>
    </div>

    <!-- Monitoring chart -->
    <div class="card" style="margin-bottom:16px">
      <div class="card-title">◈ Model Accuracy Monitoring</div>
      <div class="chart-wrap" style="height:200px">
        <canvas id="chart-accuracy"></canvas>
      </div>
    </div>

    <!-- Quick actions -->
    <div class="card">
      <div class="card-title">◈ Quick Actions</div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <a href="http://localhost:5000" target="_blank" class="btn btn-ghost">📊 Open MLflow UI</a>
        <a href="http://localhost:8080" target="_blank" class="btn btn-ghost">✈️ Open Airflow UI</a>
        <a href="http://localhost:8000/docs" target="_blank" class="btn btn-ghost">📡 Open API Docs</a>
        <button class="btn btn-ghost" id="mlops-test-all">🔁 Test All Endpoints</button>
      </div>
    </div>
  `;
}

async function loadAll() {
  await Promise.allSettled([
    checkServices(),
    loadModels(),
    renderEndpoints(),
    drawAccuracyChart(),
  ]);
}

async function checkServices() {
  const services = [
    { name: 'FastAPI',  port: 8000, url: 'http://localhost:8000/health' },
    { name: 'MLflow',   port: 5000, url: 'http://localhost:5000/' },
    { name: 'Airflow',  port: 8080, url: 'http://localhost:8080/health' },
    { name: 'Ollama',   port: 11434, url: 'http://localhost:11434/' },
  ];

  const results = await Promise.allSettled(
    services.map(s => fetch(s.url, { signal: AbortSignal.timeout(3000) }))
  );

  document.getElementById('mlops-services').innerHTML = services.map((s, i) => {
    const ok    = results[i].status === 'fulfilled' && results[i].value.ok !== false;
    const color = ok ? 'var(--green)' : 'var(--red)';
    return `<div class="kpi-card">
      <div class="kpi-icon" style="font-size:24px">${['📡','📊','✈️','🦙'][i]}</div>
      <div class="kpi-label">${s.name}</div>
      <div class="kpi-value" style="color:${color};font-size:16px;margin-top:4px">
        ${ok ? '● ONLINE' : '○ OFFLINE'}
      </div>
      <div class="kpi-sub">:${s.port}</div>
    </div>`;
  }).join('');
}

async function loadModels() {
  const el = document.getElementById('mlops-models');
  if (!el) return;
  try {
    const h = await API.health();
    const models = h.model_list || [];

    if (!models.length) {
      el.innerHTML = `<div style="color:var(--muted);font-size:12px;padding:8px">
        No models found. Run 04_ml_pipeline.ipynb first.
      </div>`;
      return;
    }

    // Group by type
    const groups = { rf: [], xgb: [], prophet: [], lstm: [], scaler: [] };
    models.forEach(m => {
      if (m.startsWith('rf_'))      groups.rf.push(m);
      else if (m.startsWith('xgb_')) groups.xgb.push(m);
      else if (m.startsWith('prophet_')) groups.prophet.push(m);
      else if (m.startsWith('lstm_'))  groups.lstm.push(m);
      else if (m.startsWith('scaler_')) groups.scaler.push(m);
    });

    el.innerHTML = Object.entries(groups)
      .filter(([,v]) => v.length)
      .map(([type, files]) => `
        <div style="margin-bottom:12px">
          <div style="font-size:10px;color:var(--muted);font-weight:700;letter-spacing:0.1em;
            text-transform:uppercase;margin-bottom:6px">${type.toUpperCase()}</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            ${files.map(f => {
              const ticker = f.replace(/^(rf_|xgb_|prophet_|lstm_|scaler_rf_|scaler_)/, '').replace('.pkl','').replace('.pt','');
              return `<span style="padding:3px 8px;border-radius:4px;
                background:var(--accent)18;border:1px solid var(--accent)33;
                color:var(--accent);font-size:10px;font-family:var(--font-mono)">${ticker}</span>`;
            }).join('')}
          </div>
        </div>
      `).join('');

    el.innerHTML += `<div style="font-size:10px;color:var(--muted);margin-top:8px">
      ${fmt.int(h.db_records)} rows in DB · ${models.length} model files
    </div>`;

  } catch(e) {
    el.innerHTML = `<div style="color:var(--red);font-size:12px">${e.message}</div>`;
  }
}

function renderEndpoints() {
  const el = document.getElementById('mlops-endpoints');
  if (!el) return;
  const endpoints = [
    { method: 'GET',  path: '/health',  desc: 'System health check' },
    { method: 'GET',  path: '/tickers', desc: 'Available tickers' },
    { method: 'POST', path: '/predict', desc: 'ML buy/sell signal' },
    { method: 'POST', path: '/forecast',desc: 'Prophet 30d forecast' },
    { method: 'POST', path: '/chat',    desc: 'RAG chatbot' },
    { method: 'POST', path: '/compare', desc: 'Multi-stock compare' },
  ];
  const methodColor = { GET: 'var(--green)', POST: 'var(--accent)' };

  el.innerHTML = endpoints.map(e => `
    <div style="display:flex;align-items:center;gap:10px;padding:7px 0;
      border-bottom:1px solid var(--border)">
      <span style="font-size:9px;font-weight:700;color:${methodColor[e.method]};
        background:${methodColor[e.method]}18;border:1px solid ${methodColor[e.method]}44;
        padding:2px 6px;border-radius:4px;font-family:var(--font-mono);min-width:36px;text-align:center">
        ${e.method}</span>
      <span style="font-family:var(--font-mono);font-size:11px;color:var(--text);flex:1">${e.path}</span>
      <span style="font-size:10px;color:var(--muted)">${e.desc}</span>
    </div>`).join('');
}

function drawAccuracyChart() {
  const canvas = document.getElementById('chart-accuracy');
  if (!canvas) return;
  charts.accuracy = destroyChart(charts.accuracy);
  const c = getThemeColors();

  // Simulated monitoring data (in real usage, would come from monitoring_report.csv)
  const tickers = State.get('tickers').slice(0, 5);
  const labels  = ['7d', '14d', '21d', '30d', '60d', 'Full'];
  const datasets = tickers.map((t, i) => {
    const palette = [c.accent, c.green, c.purple, c.gold, c.red];
    const base    = 0.52 + i * 0.03;
    return {
      label: t,
      data: labels.map(() => +(base + (Math.random() - 0.4) * 0.12).toFixed(3)),
      borderColor: palette[i % palette.length],
      backgroundColor: 'transparent',
      borderWidth: 1.5, tension: 0.4, pointRadius: 3,
      pointBackgroundColor: palette[i % palette.length],
    };
  });

  charts.accuracy = new Chart(canvas.getContext('2d'), {
    type: 'line',
    data: { labels, datasets },
    options: {
      ...baseChartOptions(),
      scales: {
        ...baseChartOptions().scales,
        y: {
          ...baseChartOptions().scales.y,
          min: 0.4, max: 0.8,
          title: { display: true, text: 'Accuracy', color: c.muted },
        },
      },
    },
  });
}

async function testAllEndpoints() {
  toast('Testing all endpoints...', 'info', 2000);
  const ticker = State.get('selectedTicker');
  const tests = [
    { name: 'health',  fn: () => API.health() },
    { name: 'tickers', fn: () => API.tickers() },
    { name: 'predict', fn: () => API.predict(ticker) },
    { name: 'forecast',fn: () => API.forecast(ticker, 7) },
    { name: 'compare', fn: () => API.compare([ticker]) },
  ];
  for (const t of tests) {
    try {
      await t.fn();
      toast(`✓ /${t.name}`, 'success', 1500);
    } catch(e) {
      toast(`✕ /${t.name}: ${e.message}`, 'error', 2500);
    }
    await new Promise(r => setTimeout(r, 400));
  }
}

function bindEvents() {
  document.getElementById('mlops-refresh')?.addEventListener('click', () => {
    loadAll();
    toast('Refreshing...', 'info', 1000);
  });
  document.getElementById('mlops-test-all')?.addEventListener('click', testAllEndpoints);
  document.addEventListener('axiom:theme', () => {
    charts.accuracy = destroyChart(charts.accuracy);
    drawAccuracyChart();
  });
}
