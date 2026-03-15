from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pathlib import Path
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import pandas as pd
import numpy as np
import pickle, os, warnings

warnings.filterwarnings("ignore")

from sqlalchemy import create_engine
from datetime import datetime

app = FastAPI(
    title="Stock Market Trend Analyzer API",
    description="ML-powered stock analysis: predictions, forecasts, RAG chatbot",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"]
)

DB_PATH   = os.environ.get("DB_PATH", "./data/stocks.db")
MODEL_DIR = os.environ.get("MODEL_DIR", "./models")
FAISS_DIR = os.environ.get("FAISS_DIR", "./data/faiss_index")

engine = create_engine(f"sqlite:///{DB_PATH}")


# ---------------- REQUEST MODELS ----------------

class PredictRequest(BaseModel):
    ticker: str
    model: Optional[str] = "random_forest"


class ForecastRequest(BaseModel):
    ticker: str
    days: Optional[int] = 30


class ChatRequest(BaseModel):
    question: str
    chat_history: Optional[List[dict]] = []


class CompareRequest(BaseModel):
    tickers: List[str]
    metrics: Optional[List[str]] = ["close", "rsi_14", "macd"]


# ---------------- HEALTH ----------------

@app.get("/health")
def health_check():
    try:
        df = pd.read_sql("SELECT COUNT(*) as n FROM ohlcv", engine)
        n  = int(df["n"].iloc[0])
    except:
        n = 0

    models = (
        [f for f in os.listdir(MODEL_DIR) if f.endswith(".pkl")]
        if os.path.exists(MODEL_DIR) else []
    )

    return {
        "status": "healthy",
        "timestamp": datetime.now().isoformat(),
        "db_records": n,
        "models_loaded": len(models),
        "model_list": models
    }


# ---------------- TICKERS ----------------

@app.get("/tickers")
def get_tickers():
    try:
        df = pd.read_sql("SELECT DISTINCT ticker FROM ohlcv ORDER BY ticker", engine)
        return {"tickers": df["ticker"].tolist()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ---------------- PREDICT ----------------

@app.post("/predict")
def predict_signal(req: PredictRequest):

    ticker = req.ticker.upper()

    try:

        ml_df = pd.read_sql(
            f"SELECT * FROM ml_features WHERE ticker='{ticker}' ORDER BY date DESC LIMIT 1",
            engine,
            parse_dates=["date"]
        )

        if ml_df.empty:
            raise HTTPException(status_code=404, detail=f"No data for {ticker}")

        rf_path     = f"{MODEL_DIR}/rf_{ticker}.pkl"
        scaler_path = f"{MODEL_DIR}/scaler_rf_{ticker}.pkl"
        xgb_path    = f"{MODEL_DIR}/xgb_{ticker}.pkl"

        use_rf = req.model == "random_forest"
        model_path = rf_path if use_rf else xgb_path

        if not os.path.exists(model_path):
            raise HTTPException(status_code=404, detail=f"Model not found for {ticker}")

        if not os.path.exists(scaler_path):
            raise HTTPException(status_code=404, detail=f"Scaler not found for {ticker}")

        with open(model_path, "rb") as f:
            model = pickle.load(f)

        with open(scaler_path, "rb") as f:
            scaler = pickle.load(f)

        exclude = ["date","ticker","target_return_1d","target_direction","target_signal"]

        feature_cols = [
            c for c in ml_df.columns
            if c not in exclude
            and ml_df[c].dtype in ["float64","float32","int64","int32"]
        ][:scaler.n_features_in_]

        X = scaler.transform(ml_df[feature_cols].fillna(0).values)

        pred = model.predict(X)[0]

        prob = model.predict_proba(X)[0].tolist() if hasattr(model, "predict_proba") else None

        row = ml_df.iloc[0]

        return {
            "ticker": ticker,
            "date": str(row.get("date","N/A")),
            "model": req.model,
            "prediction": int(pred),
            "signal": "BUY" if pred == 1 else "SELL",
            "confidence": round(max(prob),4) if prob else None,
            "last_close": round(float(row.get("close",0)),2),
            "rsi_14": round(float(row.get("rsi_14",0)),2),
            "macd": round(float(row.get("macd",0)),4),
            "volatility_20": round(float(row.get("volatility_20",0)),4)
        }

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ---------------- FORECAST ----------------

@app.post("/forecast")
def forecast_price(req: ForecastRequest):

    ticker = req.ticker.upper()

    try:

        model_path = f"{MODEL_DIR}/prophet_{ticker}.pkl"

        if not os.path.exists(model_path):
            raise HTTPException(status_code=404, detail=f"Prophet model not found for {ticker}")

        with open(model_path, "rb") as f:
            model = pickle.load(f)

        future = model.make_future_dataframe(periods=req.days, freq="B")

        forecast = model.predict(future)

        latest = forecast.tail(req.days)[["ds","yhat","yhat_lower","yhat_upper"]]

        return {
            "ticker": ticker,
            "forecast_days": req.days,
            "forecast": [
                {
                    "date": str(r.ds.date()),
                    "predicted": round(r.yhat,2),
                    "lower": round(r.yhat_lower,2),
                    "upper": round(r.yhat_upper,2)
                }
                for r in latest.itertuples()
            ]
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ---------------- CHAT (RAG + FAISS) ----------------

@app.post("/chat")
def chat_with_analyst(req: ChatRequest):

    try:

        import faiss
        from pathlib import Path

        try:
            from langchain_ollama import OllamaLLM as LLM
        except ImportError:
            from langchain_community.llms import Ollama as LLM

        faiss_path = Path(FAISS_DIR) / "langchain_faiss"

        index = faiss.read_index(str(faiss_path / "index.faiss"))

        with open(faiss_path / "index.pkl", "rb") as f:
            store = pickle.load(f)

        docs = store["docs"]
        vec  = store["vectorizer"]

        q = vec.transform([req.question]).toarray().astype("float32")

        n = np.linalg.norm(q)

        if n > 0:
            q = q / n

        _, indices = index.search(q, 5)

        top_docs = [docs[i] for i in indices[0] if 0 <= i < len(docs)]

        sep = "\n\n---\n\n"

        ctx = sep.join(d["text"] for d in top_docs)

        sources = list(set(d["ticker"] for d in top_docs))

        ollama_url = os.environ.get("OLLAMA_BASE_URL", "http://localhost:11434")
        ollama_model = os.environ.get("OLLAMA_MODEL", "llama3")

        llm = LLM(
            model=ollama_model,
            base_url=ollama_url,
            temperature=0.1,
            num_predict=512
        )

        lines = [
            "You are an expert stock market analyst.",
            "Use ONLY the context below to answer. Be specific with numbers.",
            "",
            "=== CONTEXT ===",
            ctx,
            "===============",
            "",
            "Question: " + req.question,
            "",
            "Analysis:"
        ]

        answer = llm.invoke("\n".join(lines))

        return {
            "question": req.question,
            "answer": answer,
            "sources": sources
        }

    except Exception as e:
        import traceback
        raise HTTPException(status_code=500, detail="Chat error: " + traceback.format_exc())


# ---------------- COMPARE ----------------

@app.post("/compare")
def compare_stocks(req: CompareRequest):

    tickers = [t.upper() for t in req.tickers]

    try:

        placeholders = ",".join([f"'{t}'" for t in tickers])

        df = pd.read_sql(f"""
            SELECT ticker, date, close, rsi_14, macd, volatility_20, daily_return, sma_20
            FROM ml_features
            WHERE ticker IN ({placeholders})
            AND date = (SELECT MAX(date) FROM ml_features WHERE ticker = ml_features.ticker)
        """, engine, parse_dates=["date"])

        result = {}

        for _, row in df.iterrows():

            t = row["ticker"]
            rsi = float(row.get("rsi_14",50))

            result[t] = {
                "date": str(row.get("date","N/A")),
                "last_close": round(float(row.get("close",0)),2),
                "daily_return": round(float(row.get("daily_return",0)),3),
                "rsi_14": round(rsi,2),
                "rsi_signal": "Overbought" if rsi > 70 else ("Oversold" if rsi < 30 else "Neutral"),
                "macd": round(float(row.get("macd",0)),4),
                "volatility_20": round(float(row.get("volatility_20",0)),4)
            }

        return {"comparison": result, "tickers": tickers}

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ---------------- SERVE FRONTEND ----------------

FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"

@app.get("/")
def serve_index():
    return FileResponse(FRONTEND_DIR / "index.html")

app.mount("/", StaticFiles(directory=str(FRONTEND_DIR)), name="frontend")