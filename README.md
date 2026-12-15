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

## Design Decisions & Trade-offs

### CAP Theorem

Different parts of the system make different choices, depending on what a wrong answer costs.

| Feature | Leans toward | Why |
|---|---|---|
| **Seat booking** | **CP** (Consistency over Availability) | Double-booking a seat is worse than a failed request. Seats are locked atomically with Redis + Lua, and the booking is then confirmed in MySQL. If the lock can't be taken, the request is rejected instead of guessed. |
| **Movie catalog** | **AP** (Availability over Consistency) | Listings are served from the Redis cache. A user may see data up to one TTL old, but the page stays fast and works even if MySQL is slow. |
| **Rate limiting** | **AP** *(Availability over Consistency)* | If Redis is unreachable the limiter fails open and lets traffic through, so users aren't locked out. Change this to fail closed if you value protection over availability. |
| **JWT auth** | **AP** | The gateway verifies tokens statelessly, with no database call per request. |

> **Note:** MySQL and Redis each run as a single node here, so there is no network partition between replicas. CAP describes how the system *would* behave once it is replicated.


### Trade-offs

| Decision | Benefit | Cost |
|---|---|---|
| **Redis cache (cache-aside) for movies** | Faster reads and less load on MySQL | Stale data until the TTL expires or the entry is invalidated |
| **Redis + Lua for seat locks** | Atomic check-and-lock with no race conditions | Redis becomes a critical dependency for booking |
| **Lock TTL on seats** | Abandoned bookings free their seats automatically | A slow payment can lose its lock before it finishes |
| **Sliding-window limiter** | Smoother and fairer than fixed windows | More memory and a bit more Redis work per request |
| **Stateless JWT at the gateway** | No session store and easy horizontal scaling | A token can't be revoked before it expires |
| **Separate services with their own databases** | Independent deployment and scaling | More moving parts, and no cross-service transactions |
| **Local LLM (Ollama) for support** | No API cost and data stays private | Slower and less accurate than hosted models, and needs a capable machine |


---
## Service port

| Service | Tech | Port |
|---|---|---|
| API Gateway | Spring Cloud Gateway | `8000` |
| Rate Limiter Service | Spring Boot | `8001` |
| Movie & Auth Service | Spring Boot | `8002` |
| Booking Service | Spring Boot | `8003` |
| RAG Support | FastAPI | `8004` |
| Frontend | React + Vite | `5173` |
| MySQL | | `3306` |
| Redis | | `6379` |
| Ollama | | `11434` |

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



### 4. Pull the local LLM

```bash
ollama pull llama3
```

### 5. Run the backend services

Start each service in its own terminal:

```bash
# Auth Service
cd auth-service && mvn spring-boot:run

# Movie Service
cd movie-service && mvn spring-boot:run

# Booking Service
cd booking-service && mvn spring-boot:run

# API Gateway
cd api-gateway && mvn spring-boot:run
```

### 6. Run the RAG support service

```bash
cd rag-support
pip install -r requirements.txt
uvicorn main:app --reload --port 8004
```

### 7. Run the frontend

```bash
cd frontend
npm install
npm run dev
```

The API will be available at `http://localhost:8000`, and the frontend at `http://localhost:5173`.

---

## API Endpoints

All requests go through the gateway at `http://localhost:8000`. Protected routes need the header `Authorization: Bearer <token>`.

**Auth**
- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Log in and receive a JWT

**Movies** (cached in Redis)
- `GET /api/movies` - List all movies
- `GET /api/movies/:id` - Get movie details
- `POST /api/movies` - Add a movie
- `PUT /api/movies/:id` - Update a movie
- `DELETE /api/movies/:id` - Delete a movie

**Bookings** (seat locking with Redis + Lua)
- `POST /api/bookings` - Book seats
- `GET /api/bookings/:id` - Get a booking
- `DELETE /api/bookings/:id` - Cancel a booking

**AI Support**
- `POST /api/support/ask` - Ask the RAG assistant a question

---


