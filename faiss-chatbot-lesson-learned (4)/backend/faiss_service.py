import faiss
import numpy as np
import json
import sys
import os
from sentence_transformers import SentenceTransformer

# Load the model
model = SentenceTransformer('all-MiniLM-L6-v2')

# FAISS index file
INDEX_FILE = 'backend/faiss_data/faiss.index'
MAPPING_FILE = 'backend/faiss_data/id_mapping.json'

def create_embeddings(texts):
    """Create embeddings for a list of texts"""
    return model.encode(texts, show_progress_bar=False)

def build_index(lessons_file):
    """Build FAISS index from lessons data"""
    try:
        # Load lessons
        with open(lessons_file, 'r', encoding='utf-8') as f:
            lessons = json.load(f)
        
        if not lessons:
            print(json.dumps({"message": "No lessons to index"}))
            return
        
        # Prepare texts for embedding (combine relevant fields)
        texts = []
        id_mapping = []
        
        for lesson in lessons:
            # Combine multiple fields to create a rich text representation
            text_parts = [
                lesson.get('projectName', ''),
                lesson.get('discipline', ''),
                lesson.get('description', ''),
                lesson.get('llType', ''),
                lesson.get('rootCause', ''),
                lesson.get('correctiveAction', ''),
                lesson.get('notes', '')
            ]
            combined_text = ' '.join(filter(None, text_parts))
            texts.append(combined_text)
            id_mapping.append(lesson['id'])
        
        # Create embeddings
        embeddings = create_embeddings(texts)
        
        # Build FAISS index
        dimension = embeddings.shape[1]
        index = faiss.IndexFlatL2(dimension)
        index.add(embeddings.astype('float32'))
        
        # Save index and mapping
        faiss.write_index(index, INDEX_FILE)
        with open(MAPPING_FILE, 'w') as f:
            json.dump(id_mapping, f)
        
        print(json.dumps({"message": f"Successfully indexed {len(lessons)} lessons", "count": len(lessons)}))
    
    except Exception as e:
        print(json.dumps({"error": str(e)}))

def search(query, top_k=5, lessons_file=None):
    """Search for similar lessons using FAISS"""
    try:
        # Check if index exists
        if not os.path.exists(INDEX_FILE) or not os.path.exists(MAPPING_FILE):
            print(json.dumps({"error": "FAISS index not found. Please build index first."}))
            return
        
        # Load index and mapping
        index = faiss.read_index(INDEX_FILE)
        with open(MAPPING_FILE, 'r') as f:
            id_mapping = json.load(f)
        
        # Load lessons if provided
        lessons = []
        if lessons_file and os.path.exists(lessons_file):
            with open(lessons_file, 'r', encoding='utf-8') as f:
                lessons = json.load(f)
        
        # Create query embedding
        query_embedding = create_embeddings([query])
        
        # Search
        distances, indices = index.search(query_embedding.astype('float32'), int(top_k))
        
        # Prepare results
        results = []
        for i, (distance, idx) in enumerate(zip(distances[0], indices[0])):
            if idx < len(id_mapping):
                lesson_id = id_mapping[idx]
                similarity = 1 / (1 + distance)  # Convert distance to similarity score
                
                # Find the full lesson data
                lesson_data = next((l for l in lessons if l['id'] == lesson_id), None) if lessons else None
                
                result = {
                    'id': lesson_id,
                    'similarity': float(similarity),
                    'rank': i + 1
                }
                
                if lesson_data:
                    result['lesson'] = lesson_data
                
                results.append(result)
        
        print(json.dumps({"query": query, "results": results}))
    
    except Exception as e:
        print(json.dumps({"error": str(e)}))

def main():
    if len(sys.argv) < 2:
        print(json.dumps({"error": "No command provided"}))
        return
    
    command = sys.argv[1]
    
    if command == 'build_index':
        if len(sys.argv) < 3:
            print(json.dumps({"error": "Lessons file path required"}))
            return
        build_index(sys.argv[2])
    
    elif command == 'search':
        if len(sys.argv) < 3:
            print(json.dumps({"error": "Query required"}))
            return
        query = sys.argv[2]
        top_k = int(sys.argv[3]) if len(sys.argv) > 3 else 5
        lessons_file = sys.argv[4] if len(sys.argv) > 4 else None
        search(query, top_k, lessons_file)
    
    else:
        print(json.dumps({"error": f"Unknown command: {command}"}))

if __name__ == '__main__':
    main()
