/**
 * AXIOM Global State
 * Simple reactive store shared across pages
 */

const State = {
  _data: {
    theme:        'dark',           // 'dark' | 'light'
    activePage:   'dashboard',      // current page id
    tickers:      ['AAPL','MSFT','GOOGL','TSLA','AMZN','NVDA','META','NFLX'],
    selectedTicker: 'AAPL',
    health:       null,
    predictions:  {},               // { AAPL: {...}, MSFT: {...} }
    forecasts:    {},               // { AAPL: [...] }
    compareData:  null,
    chatHistory:  [],
    apiOnline:    false,
  },

  _listeners: {},

  get(key)      { return this._data[key]; },
  set(key, val) {
    this._data[key] = val;
    (this._listeners[key] || []).forEach(fn => fn(val));
    (this._listeners['*']  || []).forEach(fn => fn(key, val));
  },

  on(key, fn)   {
    if (!this._listeners[key]) this._listeners[key] = [];
    this._listeners[key].push(fn);
  },
  off(key, fn)  {
    this._listeners[key] = (this._listeners[key] || []).filter(f => f !== fn);
  },
};

export default State;
