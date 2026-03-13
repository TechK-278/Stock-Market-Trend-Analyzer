/**
 * AXIOM — Chat Page
 * RAG chatbot via POST /chat (llama3 + FAISS)
 */

import API   from '../api/client.js';
import State from '../api/state.js';
import { toast, spinner } from '../components/ui.js';

let chatHistory = [];

export function init() {
  renderShell();
  bindEvents();
}

export function destroy() {}

function renderShell() {
  document.getElementById('page-chat').innerHTML = `
    <div class="section-header">
      <div>
        <div class="section-title">AI Analyst</div>
        <div class="section-sub">RAG chatbot · llama3 · FAISS vector store · LangChain</div>
      </div>
      <div style="display:flex;gap:8px;align-items:center">
        <span id="chat-model-pill" style="font-size:10px;color:var(--muted);font-family:var(--font-mono)">
          ◈ llama3 via Ollama
        </span>
        <button class="btn btn-ghost btn-sm" id="chat-clear">✕ Clear</button>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 280px;gap:16px;height:calc(100vh - 180px)">

      <!-- Chat panel -->
      <div class="card" style="display:flex;flex-direction:column;padding:0;overflow:hidden">
        <div id="chat-messages" style="
          flex:1;overflow-y:auto;padding:24px;
          display:flex;flex-direction:column;gap:16px;
        ">
          ${welcomeMessage()}
        </div>

        <!-- Input bar -->
        <div style="border-top:1px solid var(--border);padding:16px;display:flex;gap:10px;">
          <input id="chat-input" class="input" type="text" placeholder="Ask about any stock... (e.g. What is AAPL's RSI?)"
            style="flex:1" autocomplete="off"/>
          <button class="btn btn-primary" id="chat-send">Send ▶</button>
        </div>
      </div>

      <!-- Sidebar: quick prompts + status -->
      <div style="display:flex;flex-direction:column;gap:12px">

        <div class="card">
          <div class="card-title">◈ Quick Prompts</div>
          <div style="display:flex;flex-direction:column;gap:6px" id="quick-prompts">
            ${[
              "What is AAPL's current RSI signal?",
              "Compare NVDA vs TSLA momentum",
              "Which stocks are overbought?",
              "What does MACD indicate for MSFT?",
              "Summarize recent sentiment for META",
              "Which ticker has highest volatility?",
              "Give me a buy/sell recommendation",
              "What are the key risk factors for AMZN?",
            ].map(q => `
              <button class="quick-prompt-btn" data-q="${q}" style="
                background:var(--bg3);border:1px solid var(--border);
                color:var(--muted2);padding:8px 10px;border-radius:8px;
                font-family:var(--font-mono);font-size:10px;text-align:left;
                cursor:pointer;transition:all .15s;
              ">${q}</button>
            `).join('')}
          </div>
        </div>

        <div class="card">
          <div class="card-title">◈ System Status</div>
          <div style="display:flex;flex-direction:column;gap:8px;font-size:11px">
            <div style="display:flex;justify-content:space-between">
              <span style="color:var(--muted)">LLM</span>
              <span style="color:var(--accent)">llama3</span>
            </div>
            <div style="display:flex;justify-content:space-between">
              <span style="color:var(--muted)">Vector DB</span>
              <span style="color:var(--accent)">FAISS</span>
            </div>
            <div style="display:flex;justify-content:space-between">
              <span style="color:var(--muted)">Embeddings</span>
              <span style="color:var(--muted2)">MiniLM-L6</span>
            </div>
            <div style="display:flex;justify-content:space-between">
              <span style="color:var(--muted)">Framework</span>
              <span style="color:var(--muted2)">LangChain</span>
            </div>
            <div style="display:flex;justify-content:space-between">
              <span style="color:var(--muted)">Messages</span>
              <span id="chat-count" style="color:var(--gold)">0</span>
            </div>
          </div>
        </div>

      </div>
    </div>
  `;
}

function welcomeMessage() {
  return `
    <div style="text-align:center;padding:20px;color:var(--muted)">
      <div style="font-size:32px;margin-bottom:12px">◈</div>
      <div style="font-family:var(--font-head);font-size:16px;color:var(--text);margin-bottom:6px">
        AXIOM AI Analyst
      </div>
      <div style="font-size:11px;max-width:360px;margin:0 auto;line-height:1.6">
        Powered by llama3, LangChain LCEL, and a FAISS vector store of your live stock data.
        Ask anything about the 8 tickers in your database.
      </div>
    </div>`;
}

function appendMessage(role, text, sources = []) {
  const el    = document.getElementById('chat-messages');
  const isBot = role === 'assistant';
  const div   = document.createElement('div');
  div.style.cssText = `
    display:flex; gap:12px; align-items:flex-start;
    flex-direction:${isBot ? 'row' : 'row-reverse'};
  `;

  const avatar = document.createElement('div');
  avatar.style.cssText = `
    width:32px;height:32px;border-radius:50%;flex-shrink:0;
    display:flex;align-items:center;justify-content:center;
    font-size:14px;
    background:${isBot ? 'var(--accent)' : 'var(--bg3)'};
    color:${isBot ? 'var(--bg)' : 'var(--muted)'};
    border:1px solid ${isBot ? 'var(--accent)' : 'var(--border2)'};
  `;
  avatar.textContent = isBot ? '◈' : '↑';

  const bubble = document.createElement('div');
  bubble.style.cssText = `
    max-width:72%;padding:12px 16px;border-radius:${isBot ? '4px 14px 14px 14px' : '14px 4px 14px 14px'};
    background:${isBot ? 'var(--bg3)' : 'var(--accent)'};
    border:1px solid ${isBot ? 'var(--border2)' : 'transparent'};
    color:${isBot ? 'var(--text)' : 'var(--bg)'};
    font-size:12px; line-height:1.6;
  `;
  bubble.textContent = text;

  if (sources.length) {
    const src = document.createElement('div');
    src.style.cssText = 'margin-top:8px;padding-top:8px;border-top:1px solid var(--border);font-size:10px;color:var(--muted)';
    src.textContent = `Sources: ${sources.join(', ')}`;
    bubble.appendChild(src);
  }

  div.appendChild(avatar);
  div.appendChild(bubble);
  el.appendChild(div);
  el.scrollTop = el.scrollHeight;

  // Update count
  const countEl = document.getElementById('chat-count');
  if (countEl) countEl.textContent = ++chatHistory.length;
}

function appendTyping() {
  const el  = document.getElementById('chat-messages');
  const div = document.createElement('div');
  div.id = 'chat-typing';
  div.style.cssText = 'display:flex;gap:12px;align-items:flex-start';
  div.innerHTML = `
    <div style="width:32px;height:32px;border-radius:50%;background:var(--accent);
      display:flex;align-items:center;justify-content:center;font-size:14px;color:var(--bg)">◈</div>
    <div style="padding:14px 18px;background:var(--bg3);border:1px solid var(--border2);border-radius:4px 14px 14px 14px">
      <div style="display:flex;gap:4px;align-items:center">
        ${[0,150,300].map(d=>`
          <div style="width:6px;height:6px;border-radius:50%;background:var(--accent);
            animation:bounce .8s ${d}ms infinite ease-in-out"></div>`).join('')}
      </div>
    </div>
    <style>@keyframes bounce{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}</style>
  `;
  el.appendChild(div);
  el.scrollTop = el.scrollHeight;
}

async function sendMessage(question) {
  if (!question.trim()) return;

  const input = document.getElementById('chat-input');
  const btn   = document.getElementById('chat-send');
  if (input) input.value = '';
  if (btn)   btn.disabled = true;

  appendMessage('user', question);
  appendTyping();

  try {
    chatHistory.push({ role: 'user', content: question });
    const res = await API.chat(question, chatHistory.slice(-10));
    document.getElementById('chat-typing')?.remove();
    appendMessage('assistant', res.answer, res.sources || []);
    chatHistory.push({ role: 'assistant', content: res.answer });
    State.set('chatHistory', chatHistory);
  } catch(e) {
    document.getElementById('chat-typing')?.remove();
    appendMessage('assistant', `Error: ${e.message} — is Ollama running with llama3?`);
    toast(e.message, 'error');
  } finally {
    if (btn) btn.disabled = false;
    if (input) input.focus();
  }
}

function bindEvents() {
  const page = document.getElementById('page-chat');
  if (!page) return;

  page.addEventListener('click', (e) => {
    if (e.target.id === 'chat-send') {
      const q = document.getElementById('chat-input')?.value;
      sendMessage(q);
    }
    if (e.target.id === 'chat-clear') {
      chatHistory = [];
      document.getElementById('chat-messages').innerHTML = welcomeMessage();
      const countEl = document.getElementById('chat-count');
      if (countEl) countEl.textContent = '0';
    }
    if (e.target.classList.contains('quick-prompt-btn')) {
      sendMessage(e.target.dataset.q);
    }
    // hover style for quick prompts
    if (e.target.classList.contains('quick-prompt-btn')) {
      e.target.style.borderColor = 'var(--accent)';
      e.target.style.color = 'var(--text)';
    }
  });

  page.addEventListener('keydown', (e) => {
    if (e.target.id === 'chat-input' && e.key === 'Enter') {
      sendMessage(e.target.value);
    }
  });

  // Quick prompt hover
  page.addEventListener('mouseover', (e) => {
    if (e.target.classList.contains('quick-prompt-btn')) {
      e.target.style.borderColor = 'var(--accent)';
      e.target.style.color = 'var(--text)';
    }
  });
  page.addEventListener('mouseout', (e) => {
    if (e.target.classList.contains('quick-prompt-btn')) {
      e.target.style.borderColor = 'var(--border)';
      e.target.style.color = 'var(--muted2)';
    }
  });
}
