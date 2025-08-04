#!/usr/bin/env python3
"""
Python script to load data into Milvus with minimal memory usage
Requirements: pip install pymilvus transformers torch
"""

import os
import json
import glob
from pymilvus import connections, Collection, FieldSchema, CollectionSchema, DataType, utility
from transformers import AutoTokenizer, AutoModel
import torch

# Configuration
MILVUS_HOST = "localhost"
MILVUS_PORT = "19530"
COLLECTION_NAME = "happytalk_docs"
DIMENSION = 384
BATCH_SIZE = 5

def init_milvus():
    """Initialize Milvus connection"""
    connections.connect(host=MILVUS_HOST, port=MILVUS_PORT)
    print("✅ Connected to Milvus")

def init_embedding_model():
    """Initialize the embedding model"""
    print("Loading embedding model...")
    tokenizer = AutoTokenizer.from_pretrained('sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2')
    model = AutoModel.from_pretrained('sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2')
    print("✅ Model loaded")
    return tokenizer, model

def get_embedding(text, tokenizer, model):
    """Generate embedding for text"""
    inputs = tokenizer(text, padding=True, truncation=True, max_length=512, return_tensors='pt')
    with torch.no_grad():
        outputs = model(**inputs)
        embeddings = outputs.last_hidden_state.mean(dim=1)
        embeddings = torch.nn.functional.normalize(embeddings, p=2, dim=1)
    return embeddings[0].numpy().tolist()

def split_text(text, chunk_size=300):
    """Simple text splitter"""
    words = text.split()
    chunks = []
    
    for i in range(0, len(words), chunk_size):
        chunk = ' '.join(words[i:i + chunk_size])
        if chunk:
            chunks.append(chunk)
    
    return chunks

def process_files():
    """Process all text files and insert into Milvus"""
    tokenizer, model = init_embedding_model()
    collection = Collection(COLLECTION_NAME)
    
    # Find all text files
    text_files = glob.glob("data/extracted/**/*.txt", recursive=True)
    print(f"\n📁 Found {len(text_files)} files")
    
    total_chunks = 0
    
    for idx, file_path in enumerate(text_files):
        filename = os.path.basename(file_path)
        print(f"\n📄 Processing {idx+1}/{len(text_files)}: {filename}")
        
        try:
            with open(file_path, 'r', encoding='utf-8') as f:
                content = f.read()
            
            # Split into chunks
            chunks = split_text(content)
            print(f"  - {len(chunks)} chunks")
            
            # Process in batches
            for i in range(0, len(chunks), BATCH_SIZE):
                batch = chunks[i:i + BATCH_SIZE]
                
                ids = [f"{filename}_{idx}_{i+j}_{hash(batch[j])}" for j in range(len(batch))]
                embeddings = [get_embedding(text, tokenizer, model) for text in batch]
                metadatas = [json.dumps({"source": filename, "chunk_idx": i+j}) for j in range(len(batch))]
                
                # Insert data
                collection.insert([ids, batch[:500], embeddings, metadatas])
                total_chunks += len(batch)
                
                print(f"\r  - Progress: {min(i + BATCH_SIZE, len(chunks))}/{len(chunks)} chunks", end="")
            
            print("\n  ✅ File processed")
            
            # Flush periodically
            if (idx + 1) % 5 == 0:
                collection.flush()
                print("🔄 Data flushed")
                
        except Exception as e:
            print(f"\n  ❌ Error: {e}")
    
    # Final flush
    collection.flush()
    print(f"\n✅ Total chunks inserted: {total_chunks}")
    print(f"📊 Collection count: {collection.num_entities}")

if __name__ == "__main__":
    init_milvus()
    process_files()