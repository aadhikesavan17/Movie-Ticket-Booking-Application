# Distributed Movie Ticket Booking & AI Support Platform

## Tech Stack
- **Backend:** Java 17, Spring Boot (Spring Security, JWT Auth, Spring Data JPA, Spring Cloud Gateway)
- **Frontend:** React, Vite
- **Database & Caching:** MySQL, Redis (Atomic Lua Scripting)
- **RAG & AI:** Python, FastAPI, Uvicorn, Vector Database, Ollama (Local LLM)
- **Testing & Benchmarking:** ApacheBench (`ab`), Postman, `curl`

---

## System Architecture

<p align="center">
  <img width="100%" alt="System architecture: cache hit and miss flow" src="https://github.com/user-attachments/assets/d8959610-6a31-42ad-8c2b-4c6512c01c77" />
</p>

---

## API Endpoints

- `POST /api/auth/register` — Register a new user account
- `POST /api/auth/login` — Authenticate credentials and issue JWT
- `GET /api/movies` — Fetch cached movie catalog and show listings
- `GET /api/shows/{showId}/seats` — Retrieve real-time seat availability for a show
- `POST /api/bookings` — Atomically lock and confirm a seat reservation
- `GET /api/bookings/{bookingId}` — Fetch booking confirmation details
- `POST /api/support/ask` — Query booking and cancellation policies via RAG AI support

---

# Local Development Setup

## Prerequisites

- Java 17+, Spring Boot 4+ & Maven
- Node.js 18+ & npm (React + Vite)
- Python 3.10+ & Ollama
- MySQL 8.0+ & Redis 7.0+ (Local installation)
- Docker & Docker Compose (for containerized / AWS EC2 deployment)

## Installation

### 1. Install and start Redis

```bash
# macOS
brew install redis
brew services start redis

# Ubuntu / Debian
sudo apt install redis-server
sudo systemctl start redis

# OR run it directly
redis-server
```

### 2. Set up MySQL

```sql
CREATE DATABASE auth_db;
CREATE DATABASE movie_db;
CREATE DATABASE booking_db;
```

### 3. Set up environment variables

Edit each service's `application.properties` (or `.env` for the RAG service) if needed. The defaults should work for a local setup.

| Variable | Description | Default |
|---|---|---|
| `GATEWAY_PORT` | Port for the API Gateway | `8000` |
| `DB_URL` | MySQL connection URL | `jdbc:mysql://localhost:3306/<db_name>` |
| `DB_USER` | MySQL username | `root` |
| `DB_PASS` | MySQL password | *(your password)* |
| `REDIS_HOST` | Redis host | `localhost` |
| `REDIS_PORT` | Redis port | `6379` |
| `JWT_SECRET` | Secret key used to sign JWTs | *(set your own)* |
| `OLLAMA_URL` | Ollama server address | `http://localhost:11434` |




