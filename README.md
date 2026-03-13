# 📈 Stock Market Trend Analyzer — Full MLOps Project

A production-grade MLOps system for live stock market analysis, combining scraping, 
feature engineering (H2L/HuggingFace), ML models, RAG chatbot, and full orchestration.

---

## 🗺️ Architecture

```
Yahoo Finance / Alpha Vantage / Stooq
        │
        ▼
01_data_ingestion.ipynb        → SQLite DB (ohlcv, fundamentals, news)
        │
        ▼
02_feature_engineering.ipynb   → TA indicators + FinBERT sentiment (H2L)
        │                        + NER + FAISS embeddings
        ├──────────────────────────────────────┐
        ▼                                      ▼
03_stock_comparison_window.ipynb     04_ml_pipeline.ipynb
   (Plotly + ipywidgets UI)           LSTM · XGBoost · RF · Prophet
                                      + MLflow tracking
        │                                      │
        └──────────────┬───────────────────────┘
                       ▼
             05_rag_chatbot.ipynb
             Ollama llama3 + LangChain + FAISS
                       │
                       ▼
          06_mlops_infrastructure.ipynb
          MLflow Registry + Airflow DAG + Drift Detection
                       │
                       ▼
          07_fastapi_serving.ipynb
          FastAPI + Docker Compose (api + mlflow + airflow + ollama)
```

---

## 📓 Notebooks

| # | Notebook | Purpose |
|---|----------|---------|
| 01 | `01_data_ingestion.ipynb` | Live scraping from Yahoo Finance, Alpha Vantage, Stooq → SQLite |
| 02 | `02_feature_engineering.ipynb` | TA indicators + FinBERT sentiment + NER + FAISS embeddings |
| 03 | `03_stock_comparison_window.ipynb` | Interactive side-by-side stock comparison UI |
| 04 | `04_ml_pipeline.ipynb` | LSTM + XGBoost + Random Forest + Prophet with MLflow |
| 05 | `05_rag_chatbot.ipynb` | RAG chatbot: Ollama llama3 + LangChain + FAISS |
| 06 | `06_mlops_infrastructure.ipynb` | Model registry, Airflow DAG, drift detection, monitoring |
| 07 | `07_fastapi_serving.ipynb` | FastAPI endpoints + Docker Compose deployment |

---

## 🤗 HuggingFace (H2L) Text Engineering

| Model | Task |
|-------|------|
| `ProsusAI/finbert` | Financial sentiment analysis (positive/negative/neutral) |
| `dslim/bert-base-NER` | Named entity recognition (ORG, PER, LOC) |
| `sentence-transformers/all-MiniLM-L6-v2` | Text embeddings for RAG |

---

## 🤖 ML Models

| Model | Type | Target |
|-------|------|--------|
| LSTM | Regression | Next-day close price |
| XGBoost | 5-class classification | strong_buy / buy / hold / sell / strong_sell |
| Random Forest | Binary classification | Up (1) / Down (0) |
| Prophet | Time series forecast | 30-day price forecast with confidence intervals |

---

## 🚀 Quick Start

```bash
# 1. Install dependencies
pip install -r requirements.txt

# 2. Start Ollama (for RAG chatbot)
ollama serve
ollama pull llama3

# 3. Run notebooks in order
jupyter notebook

# 4. Deploy with Docker
docker-compose up -d

# 5. Access services
# API:     http://localhost:8000/docs
# MLflow:  http://localhost:5000
# Airflow: http://localhost:8080  (admin / admin123)
```

---

## 📡 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | System health + DB stats |
| GET | `/tickers` | Available stock tickers |
| POST | `/predict` | ML buy/sell signal (RF or XGBoost) |
| POST | `/forecast` | Prophet 30-day price forecast |
| POST | `/chat` | RAG chatbot question answering |
| POST | `/compare` | Multi-stock comparison |

---

## ✈️ Airflow Pipeline

Runs every weekday at **6 PM** (after market close):

```
data_ingestion → feature_engineering → ml_pipeline_training
                                              │
                                       mlops_monitoring
                                              │
                                      rebuild_rag_index → health_check
```

---

## 🔑 API Keys Needed

- **Alpha Vantage** (free): https://www.alphavantage.co/support/#api-key  
  Set `ALPHA_VANTAGE_KEY` in `01_data_ingestion.ipynb`

- **Yahoo Finance** and **Stooq**: No key needed ✅
