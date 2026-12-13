import json
import numpy as np
import ollama

VECTOR_DB_FILE = "vector_store.json"
SIMILARITY_THRESHOLD = 0.65  # Reject out-of-scope questions before calling the LLM

# 1. PARAGRAPH-AWARE CHUNKING: Keep complete policies intact
def chunk_text(text: str) -> list[str]:
    return [p.strip() for p in text.split("\n\n") if p.strip()]

# 2. INGESTION: Read file -> Chunk -> Generate Embeddings -> Save to JSON
def ingest_file(filepath: str):
    with open(filepath, "r", encoding="utf-8") as f:
        raw_text = f.read()

    chunks = chunk_text(raw_text)
    print(f"[1/3] Split '{filepath}' into {len(chunks)} clean policy chunks.")

    records = []
    for i, chunk in enumerate(chunks):
        res = ollama.embeddings(model="nomic-embed-text", prompt=chunk)
        records.append({
            "id": i,
            "text": chunk,
            "embedding": res["embedding"]
        })

    with open(VECTOR_DB_FILE, "w", encoding="utf-8") as f:
        json.dump(records, f)
    print(f"[2/3] Saved {len(records)} embeddings to '{VECTOR_DB_FILE}'.\n")

# 3. COSINE SIMILARITY MATH
def cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    a = np.array(vec_a)
    b = np.array(vec_b)
    return float(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b)))

# 4. RETRIEVAL + THRESHOLD GATE + GENERATION
def ask_rag(question: str, top_k: int = 1):
    with open(VECTOR_DB_FILE, "r", encoding="utf-8") as f:
        records = json.load(f)

    q_vec = ollama.embeddings(model="nomic-embed-text", prompt=question)["embedding"]

    scored_chunks = [
        (cosine_similarity(q_vec, rec["embedding"]), rec["text"])
        for rec in records
    ]
    scored_chunks.sort(key=lambda x: x[0], reverse=True)
    top_chunks = scored_chunks[:top_k]

    print(f"QUESTION: {question}")
    best_score, best_text = top_chunks[0]
    print(f"Top Match Score: {best_score:.4f} | Text: {best_text}\n")

    # Guardrail: Skip LLM call if similarity is below threshold
    if best_score < SIMILARITY_THRESHOLD:
        print("--- FINAL RAG ANSWER (Blocked by Threshold Guardrail) ---")
        print("I don't have enough information in my knowledge base to answer that.")
        print("=" * 60 + "\n")
        return

    prompt = f"""You are a helpful Uber support assistant. Use the Policy below to directly answer the user's question.

Policy:
{best_text}

User Question: {question}
Helpful Answer:"""

    print("[3/3] Generating answer from llama3.2:1b...\n")
    response = ollama.chat(
        model="llama3.2:1b",
        messages=[{"role": "user", "content": prompt}]
    )
    print("--- FINAL RAG ANSWER ---")
    print(response["message"]["content"])
    print("=" * 60 + "\n")

if __name__ == "__main__":
    ingest_file("knowledge.txt")
    ask_rag("How much do I pay if I cancel after the driver waits 6 minutes?")
    ask_rag("Do you offer helicopter rides?")