/**
 * AXIOM API Client
 * Connects to FastAPI backend at localhost:8000
 */

const API_BASE = 'http://localhost:8000';

function parseError(err, status) {
  // FastAPI validation errors: detail is an array of {msg, loc, type}
  if (Array.isArray(err.detail)) {
    return err.detail.map(d => d?.msg || d?.message || JSON.stringify(d)).join('; ');
  }
  if (typeof err.detail === 'string') return err.detail;
  if (typeof err.message === 'string') return err.message;
  return `HTTP ${status}`;
}

const API = {

  async _fetch(path, opts = {}) {
    try {
      const res = await fetch(`${API_BASE}${path}`, {
        headers: { 'Content-Type': 'application/json' },
        ...opts,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: res.statusText }));
        throw new Error(parseError(err, res.status));
      }
      return await res.json();
    } catch (e) {
      if (e.name === 'TypeError') throw new Error('Cannot reach API — is the Docker stack running?');
      throw e;
    }
  },

  health()  { return this._fetch('/health'); },
  tickers() { return this._fetch('/tickers'); },

  predict(ticker, model = 'random_forest') {
    return this._fetch('/predict', {
      method: 'POST',
      body: JSON.stringify({ ticker, model }),
    });
  },

  forecast(ticker, days = 30) {
    return this._fetch('/forecast', {
      method: 'POST',
      body: JSON.stringify({ ticker, days }),
    });
  },

  compare(tickers) {
    return this._fetch('/compare', {
      method: 'POST',
      body: JSON.stringify({ tickers }),
    });
  },

  chat(question, chat_history = []) {
    return this._fetch('/chat', {
      method: 'POST',
      body: JSON.stringify({ question, chat_history }),
    });
  },
};

export default API;
