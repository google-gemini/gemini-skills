---
name: gemini-embeddings-rag
description: Use this skill when building retrieval-augmented generation (RAG) with the Gemini API: generating and searching embeddings, choosing a vector database, or using the managed File Search tool. Covers gemini-embedding-2, gemini-embedding-001, chunking, similarity search, File Search stores, metadata filters, and citations in Python and TypeScript.
---

# Gemini embeddings and RAG skill

## Choose the right retrieval approach

| Need | Use |
| --- | --- |
| Fastest managed RAG over uploaded documents | **File Search** |
| Retrieval over text, images, documents, audio, or video; custom ranking or storage | **Your own vector store + `gemini-embedding-2`** |
| Text-only vectors or an existing text-only index | **Your own vector store + `gemini-embedding-001`** |
| A small, bounded corpus that fits comfortably in the model context window | **Long context** |

Use File Search when Google should import, chunk, index, and retrieve the corpus. Use your own vector store when you need custom chunking, hybrid retrieval, non-Gemini storage, tenant-level access control, or retrieval outside a Gemini request. Do not build RAG for context that is small, stable, and naturally sent with each request.

For current limits, supported formats, pricing, and SDK signatures, consult the live [Embeddings](https://aistudio.google.com/docs/embeddings) and [File Search](https://aistudio.google.com/docs/file-search) documentation before implementing.

## Embedding models

- **`gemini-embedding-2`** is the current multimodal model. It maps text, images, video, audio, and documents into one embedding space, enabling cross-modal retrieval. Use it for new multimodal work.
- **`gemini-embedding-001`** is text-only. Use it only for text-only workloads or compatibility with an existing index.
- Both models default to 3,072 dimensions and support Matryoshka dimension reduction. Choose **768**, **1,536**, or **3,072** dimensions once per index; store and query at exactly the same dimension.
- Never mix model IDs, dimensions, normalization strategies, or embedding-format conventions in an index. Re-embed the entire corpus when changing any of them.

### Retrieval formatting and task types

For **`gemini-embedding-2` text retrieval**, put the task in the text itself instead of sending `task_type`:

```text
# Query
task: question answering | query: How do I rotate credentials?

# Retrieved document
title: Credential policy | text: Rotate production credentials every 90 days.
```

Use a matched query/document convention throughout the index. Common task labels are `search result`, `question answering`, `fact checking`, and `code retrieval`.

For **`gemini-embedding-001`**, use `task_type` to optimize the representation: `RETRIEVAL_DOCUMENT` for indexed chunks and `RETRIEVAL_QUERY` (or the more specific `QUESTION_ANSWERING`, `FACT_VERIFICATION`, or `CODE_RETRIEVAL_QUERY`) for a query. Use `SEMANTIC_SIMILARITY` for symmetric matching, and `CLASSIFICATION` or `CLUSTERING` for those tasks.

## Build your own retrieval

### 1. Chunk deliberately

Chunk on semantic boundaries (headings, paragraphs, or code blocks), preserve the document title and source metadata, and overlap adjacent chunks only when needed to avoid splitting meaning. Start with a modest chunk size, evaluate recall on representative queries, then tune chunk size, overlap, and the number of results together. Do not embed one entire large document unless it is inherently a single short unit.

### 2. Embed documents and queries

This Python example uses `gemini-embedding-2`, 1,536 dimensions, and cosine similarity. The in-memory list is only a minimal vector-store stand-in; replace it with your database's upsert and nearest-neighbor calls in production.

```python
import math

from google import genai
from google.genai import types

client = genai.Client()
MODEL = "gemini-embedding-2"
DIMENSIONS = 1536


def embed(text: str) -> list[float]:
    response = client.models.embed_content(
        model=MODEL,
        contents=text,
        config=types.EmbedContentConfig(output_dimensionality=DIMENSIONS),
    )
    return response.embeddings[0].values


def cosine_similarity(left: list[float], right: list[float]) -> float:
    numerator = sum(a * b for a, b in zip(left, right))
    left_norm = math.sqrt(sum(a * a for a in left))
    right_norm = math.sqrt(sum(b * b for b in right))
    return numerator / (left_norm * right_norm)


chunks = [
    {"id": "rotation", "title": "Credential policy", "text": "Rotate production credentials every 90 days."},
    {"id": "incident", "title": "Incident policy", "text": "Revoke compromised credentials immediately."},
]

for chunk in chunks:
    chunk["vector"] = embed(
        f"title: {chunk['title']} | text: {chunk['text']}"
    )

question = "When should compromised credentials be revoked?"
query_vector = embed(f"task: question answering | query: {question}")
matches = sorted(
    chunks,
    key=lambda chunk: cosine_similarity(query_vector, chunk["vector"]),
    reverse=True,
)[:3]

context = "\n\n".join(
    f"[{match['title']}] {match['text']}" for match in matches
)
interaction = client.interactions.create(
    model="gemini-4-hydrogen",
    input=f"Answer only from this context:\n\n{context}\n\nQuestion: {question}",
)
print(interaction.output_text)
```

TypeScript uses the same request shape. Keep vectors and metadata together in the database; only fetch the text and source fields for the top matches.

```typescript
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({});
const response = await ai.models.embedContent({
  model: "gemini-embedding-2",
  contents: "task: search result | query: credential rotation policy",
  config: { outputDimensionality: 1536 },
});
const queryVector = response.embeddings[0].values;
```

### 3. Normalize only when the vector store requires it

Cosine similarity is usually the right starting metric. Some vector databases normalize vectors automatically or expose a cosine metric; then store the returned vectors unchanged. If your database uses dot product to emulate cosine similarity, L2-normalize **both** document and query vectors before storage/querying. Do not normalize one side only, and do not normalize again if the database already does it.

### 4. Batch safely

`gemini-embedding-001` can return individual vectors for a list of strings. `gemini-embedding-2` aggregates multiple supplied inputs into one embedding, so do not assume a list produces one vector per item. Embed its chunks individually, use controlled parallelism, or use the Batch API for large offline corpora. Preserve input-to-vector IDs, retry transient failures, and keep ingestion idempotent.

## File Search: managed RAG

File Search imports, chunks, indexes, and retrieves your files. It supports text embeddings with `gemini-embedding-001` and multimodal embeddings with `gemini-embedding-2`; audio and video are not currently supported by File Search.

### Create a store, upload a file, and query it

```python
import time

from google import genai

client = genai.Client()

store = client.file_search_stores.create(
    config={
        "display_name": "policy-library",
        "embedding_model": "models/gemini-embedding-2",
    }
)

operation = client.file_search_stores.upload_to_file_search_store(
    file="policies/credential-policy.txt",
    file_search_store_name=store.name,
    config={"display_name": "Credential policy"},
)
while not operation.done:
    time.sleep(5)
    operation = client.operations.get(name=operation.name)

interaction = client.interactions.create(
    model="gemini-4-hydrogen",
    input="When must compromised credentials be revoked?",
    tools=[{
        "type": "file_search",
        "file_search_store_names": [store.name],
    }],
)

for step in interaction.steps:
    if step.type != "model_output":
        continue
    for content in step.content:
        if content.type != "text":
            continue
        print(content.text)
        for annotation in content.annotations or []:
            if annotation.type == "file_citation":
                print(f"Source: {annotation.file_name} — {annotation.source}")
```

The equivalent TypeScript flow uses the same interaction tool shape and camel-cased store APIs:

```typescript
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({});
const store = await ai.fileSearchStores.create({
  config: {
    displayName: "policy-library",
    embeddingModel: "models/gemini-embedding-2",
  },
});

let operation = await ai.fileSearchStores.uploadToFileSearchStore({
  file: "policies/credential-policy.txt",
  fileSearchStoreName: store.name,
  config: { displayName: "Credential policy" },
});
while (!operation.done) {
  await new Promise((resolve) => setTimeout(resolve, 5_000));
  operation = await ai.operations.get({ name: operation.name });
}

const interaction = await ai.interactions.create({
  model: "gemini-4-hydrogen",
  input: "When must compromised credentials be revoked?",
  tools: [{
    type: "file_search",
    file_search_store_names: [store.name],
  }],
});

for (const step of interaction.steps) {
  if (step.type !== "model_output") continue;
  for (const content of step.content || []) {
    for (const annotation of content.annotations || []) {
      if (annotation.type === "file_citation") {
        console.log(annotation.file_name, annotation.source);
      }
    }
  }
}
```

### Import files with metadata and filter retrieval

Upload a file through the Files API first when you need metadata or reuse the upload, then import it into the store. Metadata keys are application-defined and support string and numeric values.

```python
sample_file = client.files.upload(file="policies/credential-policy.txt")
operation = client.file_search_stores.import_file(
    file_search_store_name=store.name,
    file_name=sample_file.name,
    config={
        "custom_metadata": [
            {"key": "department", "string_value": "security"},
            {"key": "year", "numeric_value": 2026},
        ]
    },
)

interaction = client.interactions.create(
    model="gemini-4-hydrogen",
    input="Summarize the credential policy.",
    tools=[{
        "type": "file_search",
        "file_search_store_names": [store.name],
        "metadata_filter": 'department="security" AND year>=2026',
    }],
)
```

Read sources from `file_citation` annotations on `model_output` content. The annotation contains the file name, document URI, source excerpt, and any `custom_metadata`; render citations from those fields rather than inferring a source from the answer text.

## Interaction state and tools

`previous_interaction_id` carries conversational state, but tool configuration is scoped to each `interactions.create` request. Re-specify the File Search tool (including the store names and any metadata filter) on **every** turn that should use it:

```python
next_turn = client.interactions.create(
    model="gemini-4-hydrogen",
    input="Give me the exact rotation interval.",
    previous_interaction_id=interaction.id,
    tools=[{
        "type": "file_search",
        "file_search_store_names": [store.name],
    }],
)
```

## Common pitfalls

- **Dimension mismatch:** a 768-dimensional query cannot search a 1,536-dimensional index. Persist model ID and dimensions with the index and validate both at query time.
- **Mixed embedding spaces:** never insert `gemini-embedding-001` and `gemini-embedding-2` vectors into the same index, even if their dimensions match.
- **Wrong retrieval convention:** for Embeddings 2 text retrieval, use a consistent query/document prompt format. For Embeddings 001, use the correct query/document `task_type` pair.
- **Incorrect batching assumption:** Embeddings 2 aggregates multiple inputs. Do not map `response.embeddings` positionally to a list of chunks without verifying the request semantics.
- **Missing tool on follow-up turns:** pass the File Search tool again with `previous_interaction_id`.
- **Ignoring citations:** surface `file_citation` annotations in the product UI, including the source metadata you need for traceability.
- **Querying before import completes:** poll the long-running operation until `done` before expecting a document to be searchable.
