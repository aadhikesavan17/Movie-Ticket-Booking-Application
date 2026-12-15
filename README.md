# Distributed Movie Ticket Booking & AI Support Platform

## Tech Stack
- **Backend:** Java 17, Spring Boot (Spring Security, JWT Auth, Spring Data JPA, Spring Cloud Gateway)
- **Frontend:** React, Vite
- **Database & Caching:** MySQL, Redis (Atomic Lua Scripting)
- **RAG & AI:** Python, FastAPI, Uvicorn, Vector Database, Ollama (Local LLM)
- **Testing & Benchmarking:** ApacheBench (`ab`), Postman, `curl`

## System Architecture

```mermaid
flowchart TD
    Client["Client / Web"]
    Gateway["Spring Cloud API Gateway :8000<br/>Stateless JWT verification<br/>Redis + Lua sliding-window rate limiter"]

    Client -->|HTTP / JWT| Gateway
    Gateway -.->|Rate limiting| RateRedis[("Redis")]

    Gateway --> Auth
    Gateway --> Movie
    Gateway --> Booking
    Gateway --> RAG

    subgraph AuthDomain["Authentication"]
        Auth["Auth Service<br/>Spring"] --> AuthDB[("MySQL")]
    end

    subgraph MovieDomain["Movies"]
        Movie["Movie Service<br/>Spring"] --> MovieCache[("Redis<br/>Cache")]
        Movie --> MovieDB[("MySQL")]
    end

    subgraph BookingDomain["Bookings"]
        Booking["Booking Service<br/>Spring"] --> BookingLock[("Redis<br/>Lock")]
        Booking --> BookingDB[("MySQL")]
    end

    subgraph SupportDomain["AI Support"]
        RAG["RAG Support<br/>FastAPI"] --> Vector[("Vector DB")]
        RAG --> Ollama["Ollama<br/>LLM"]
    end

    classDef client fill:#f1f5f9,stroke:#475569,color:#0f172a
    classDef gateway fill:#ede9fe,stroke:#7c3aed,color:#2e1065
    classDef service fill:#dbeafe,stroke:#2563eb,color:#172554
    classDef data fill:#dcfce7,stroke:#16a34a,color:#052e16
    classDef llm fill:#ffedd5,stroke:#ea580c,color:#431407

    class Client client
    class Gateway gateway
    class Auth,Movie,Booking,RAG service
    class RateRedis,AuthDB,MovieCache,MovieDB,BookingLock,BookingDB,Vector data
    class Ollama llm
```
