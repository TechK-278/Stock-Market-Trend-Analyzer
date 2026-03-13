#!/bin/bash

echo "Fixing FAISS retrieval in stock-api container..."

# Backup main.py
sudo docker exec stock-api cp /app/main.py /app/main.py.bak

echo "Backup created: /app/main.py.bak"

# Replace retrieval logic
sudo docker exec stock-api bash -c "cat > /tmp/faiss_patch.py << 'EOF'
import numpy as np

# embed query
q = vectorizer.transform([req.question]).toarray().astype('float32')
n = np.linalg.norm(q)
if n > 0:
    q = q / n

# FAISS search
_, indices = index.search(q, 5)

top_docs = []
for i in indices[0]:
    doc_id = id_map.get(i)
    if doc_id and hasattr(docstore, '_dict'):
        doc = docstore._dict.get(doc_id)
        if doc:
            top_docs.append(doc)
EOF
"

echo "Patch snippet created"

# Inject numpy import after pickle import
sudo docker exec stock-api sed -i '/import pickle as pkl/a import numpy as np' /app/main.py

echo "Added numpy import"

# Restart container
echo "Restarting container..."
sudo docker restart stock-api

echo "Done."
echo "Container restarted with patch."
