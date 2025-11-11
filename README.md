
# Context-M

Context-M is a full-stack chat application that allows users to interact with documents. The application is built with a React frontend and a Python (FastAPI) backend.

## Features

- User authentication
- Document upload and management
- Chat with documents using a large language model
- Vector search for document retrieval

## Tech Stack

### Frontend

- **Framework:** React with Vite
- **UI:** Shadcn UI, Tailwind CSS
- **Routing:** React Router
- **State Management:** React Query, React Context
- **Dependencies:**
  - `axios` for HTTP requests
  - `supabase-js` for Supabase integration
  - `react-markdown` for rendering markdown

### Backend

- **Framework:** FastAPI
- **Database:** PostgreSQL
- **Vector Database:** Qdrant
- **AI:**
  - Groq for language models
  - FastEmbed for text embeddings
- **Authentication & File Storage:** Supabase

## Getting Started

### Prerequisites

- Docker
- Docker Compose

### Installation

1. **Clone the repository:**

   ```bash
   git clone <repository-url>
   cd context-m
   ```

2. **Set up environment variables:**

   Create `.env` files in the `frontend` and `backend` directories and add the necessary environment variables.

3. **Run the application:**

   ```bash
   docker-compose up -d
   ```

The frontend will be available at `http://localhost:8080` and the backend at `http://localhost:8000`.

## Project Structure

```
.
├── backend/            # FastAPI backend
│   ├── app/
│   ├── Dockerfile
│   └── pyproject.toml
├── frontend/           # React frontend
│   ├── src/
│   ├── Dockerfile
│   └── package.json
└── docker-compose.yml  # Docker Compose configuration
```
