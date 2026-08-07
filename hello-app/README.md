# Hello App

A full-stack "Hello World" app: a Node.js/Express API backend and a React (Vite) frontend that fetches and displays the message.

## Structure

- `backend/` — Express API server, exposes `GET /api/hello`
- `frontend/` — React app (Vite), fetches from the backend and renders the message

## Usage

### 1. Start the backend

```bash
cd backend
npm install
npm start
```

Runs on http://localhost:3001

### 2. Start the frontend

```bash
cd frontend
npm install
npm run dev
```

Runs on http://localhost:5173 and fetches the message from the backend.

Optionally copy `frontend/.env.example` to `frontend/.env` to point at a different backend URL via `VITE_API_URL`.
