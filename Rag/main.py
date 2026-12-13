import json
import os
import numpy as np
import ollama
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

app = FastAPI(title="CineBook RAG Support Service", version="1.0.0")

KNOWLEDGE_FILE = "knowledge.txt"
VECTOR_DB_FILE = "vector_store.json"
SIMILARITY_THRESHOLD = 0.65


class QuestionRequest(BaseModel):
    question: str


class SupportResponse(BaseModel):
    answer: str
    confidence: float
    source_policy: str | None = None


def chunk_text(text: str) -> list[str]:
    return [p.strip() for p in text.split("\n\n") if p.strip()]


def cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    a = np.array(vec_a)
    b = np.array(vec_b)
    return float(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b)))


def build_vector_store():
    if not os.path.exists(KNOWLEDGE_FILE):
        raise FileNotFoundError(f"{KNOWLEDGE_FILE} not found")

    with open(KNOWLEDGE_FILE, "r", encoding="utf-8") as f:
        chunks = chunk_text(f.read())

    records = []
    for i, chunk in enumerate(chunks):
        embedding = ollama.embeddings(model="nomic-embed-text", prompt=chunk)["embedding"]
        records.append({"id": i, "text": chunk, "embedding": embedding})

    with open(VECTOR_DB_FILE, "w", encoding="utf-8") as f:
        json.dump(records, f)

    return len(records)


# Automatically index policies on startup if vector_store.json doesn't exist yet
@app.on_event("startup")
def startup_event():
    if not os.path.exists(VECTOR_DB_FILE):
        build_vector_store()


@app.get("/api/support/health")
def health_check():
    return {"status": "UP", "service": "rag-support-service", "port": 8004}


@app.post("/api/support/ingest")
def ingest_policies():
    count = build_vector_store()
    return {"message": f"Successfully indexed {count} policy chunks."}


@app.post("/api/support/ask", response_model=SupportResponse)
def ask_support(payload: QuestionRequest):
    if not payload.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty")

    if not os.path.exists(VECTOR_DB_FILE):
        build_vector_store()

    with open(VECTOR_DB_FILE, "r", encoding="utf-8") as f:
        records = json.load(f)

    q_vec = ollama.embeddings(model="nomic-embed-text", prompt=payload.question)["embedding"]

    scored = [
        (cosine_similarity(q_vec, rec["embedding"]), rec["text"])
        for rec in records
    ]
    scored.sort(key=lambda x: x[0], reverse=True)
    best_score, best_text = scored[0]

    # Guardrail: Block out-of-scope questions before calling the LLM
    if best_score < SIMILARITY_THRESHOLD:
        return SupportResponse(
            answer="I don't have enough information in our theater policies to answer that. Please contact support@cinebook.in.",
            confidence=round(best_score, 4),
            source_policy=None
        )

    prompt = f"""You are a helpful CineBook movie ticket support assistant. Use ONLY the policy below to answer the customer's question clearly and concisely.

Policy:
{best_text}

Customer Question: {payload.question}
Answer:"""

    response = ollama.chat(
        model="llama3.2:1b",
        messages=[{"role": "user", "content": prompt}]
    )

    return SupportResponse(
        answer=response["message"]["content"].strip(),
        confidence=round(best_score, 4),
        source_policy=best_text
    )