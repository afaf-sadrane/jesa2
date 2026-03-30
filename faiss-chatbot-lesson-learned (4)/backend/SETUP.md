# JESA Lessons Learned Backend Setup

## Prerequisites

1. Node.js (v16 or higher)
2. Python (v3.8 or higher)
3. pip (Python package manager)

## Installation Steps

### 1. Install Node.js dependencies
```bash
cd backend
npm install
```

### 2. Install Python dependencies
```bash
pip install faiss-cpu sentence-transformers numpy
```

Note: For GPU support, install `faiss-gpu` instead of `faiss-cpu` (requires CUDA).

### 3. Start the backend server
```bash
npm start
```

The server will run on `http://localhost:5000`

## API Endpoints

- `POST /api/upload` - Upload Excel file
- `POST /api/lessons` - Add new lesson
- `GET /api/lessons` - Get all lessons
- `DELETE /api/lessons/:id` - Delete lesson
- `POST /api/search` - Search using FAISS
- `GET /api/export` - Export lessons to Excel

## FAISS Integration

The backend uses:
- **FAISS** (Facebook AI Similarity Search) for efficient similarity search
- **Sentence-Transformers** (all-MiniLM-L6-v2) for text embeddings
- Cosine similarity for ranking results

## Excel File Format

Required columns:
- project Name
- disciplin
- description
- LL type
- prescreening
- critical rating
- root cause
- corrective action
- status
- planned date
- actual date
- notes
