# AXIOM Frontend

Multi-file frontend for the Stock Market Intelligence Platform.

## Project Structure

```
axiom/
├── index.html              ← Entry point (open this in browser)
│
├── css/
│   └── main.css            ← Design tokens, layout, components
│
└── js/
    ├── app.js              ← Router, theme, ticker strip
    │
    ├── api/
    │   ├── client.js       ← FastAPI client (all fetch calls)
    │   └── state.js        ← Global reactive state store
    │
    ├── components/
    │   ├── charts.js       ← Chart.js helpers, theme-aware colors
    │   └── ui.js           ← Toast, spinner, badges, formatters
    │
    └── pages/
        ├── dashboard.js    ← Live KPIs, price chart, signal table
        ├── compare.js      ← Multi-ticker comparison
        ├── forecast.js     ← Prophet forecast chart + table
        ├── chat.js         ← RAG chatbot (llama3 + FAISS)
        └── mlops.js        ← Service health, model registry
```

## How to Run

### Option 1 — Python simple server (recommended)
```bash
cd /path/to/axiom
python3 -m http.server 3000
# Open http://localhost:3000
```

### Option 2 — VS Code Live Server
Install the Live Server extension, right-click `index.html` → Open with Live Server.

### Option 3 — npx serve
```bash
npx serve . -p 3000
```

## API Connection

The frontend connects to `http://localhost:8000` (your FastAPI Docker container).

Make sure the stack is running:
```bash
cd ~/aa
sudo docker compose up -d
```

## Pages

| Page | Route | Description |
|------|-------|-------------|
| Dashboard | `/` | Live KPIs, price chart, all-ticker signal table |
| Compare | nav | Multi-stock comparison via /compare |
| Forecast | nav | Prophet 30-day forecast via /forecast |
| AI Analyst | nav | RAG chatbot via /chat (llama3) |
| MLOps | nav | Service health, model registry, endpoint tester |

## Features

- **Real API integration** — all data from your FastAPI backend
- **Theme toggle** — dark/light, persisted to localStorage
- **Auto-refresh** — health check every 60s
- **Responsive** — works on tablets
- **ES Modules** — modern JS, no bundler needed
