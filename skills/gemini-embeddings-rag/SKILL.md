---
name: gemini-embeddings-rag
description: "Use this skill when building retrieval-augmented generation (RAG) with the Gemini API: generating and searching embeddings, choosing a vector database, or using the managed File Search tool. Covers gemini-embedding-2, gemini-embedding-001, chunking, similarity search, File Search stores, metadata filters, and citations in Python and TypeScript."
---

# Gemini embeddings and RAG skill

## Read the live documentation first

Before writing embedding or File Search code, fetch these agent-readable sources for current SDK signatures, parameters, limits, supported formats, and pricing:

- [Embeddings](https://aistudio.google.com/docs/embeddings.md)
- [File Search](https://aistudio.google.com/docs/file-search.md)
- [Gemini documentation index](https://aistudio.google.com/llms.txt)

Use the current SDKs: `google-genai` for Python and `@google/genai` for JavaScript and TypeScript. Do not use legacy `google-generativeai` or `@google/generative-ai`, or deprecated embedding models such as `text-embedding-004` and `embedding-001`.

## Choose the right retrieval approach

| Need | Use |
| --- | --- |
| Custom chunking, hybrid retrieval, access control, reranking, or non-Gemini storage | **Your own vector store + embeddings** |
| Text-only vectors or an existing text-only index | **Your own vector store + `gemini-embedding-001`** |
| Managed RAG hosted by Google, without retrieval infrastructure | **File Search** |
| A small, bounded corpus that fits comfortably in the model context window | **Long context** |

File Search is fully hosted and cost-effective when you want Google to import, chunk, index, and retrieve documents. Use your own vector store when you need control over retrieval or storage. Do not build RAG for context that is small, stable, and naturally sent with each request.

## Current embedding models

- **`gemini-embedding-2`** maps text, images, video, audio, and documents into a unified embedding space. Use it for new multimodal work.
- **`gemini-embedding-001`** is text-only. Use it for text-only workloads or compatibility with an existing index.

## Embedding design

### Dimensions and index consistency

Both current embedding models default to 3,072 dimensions and support Matryoshka Representation Learning. Request 768, 1,536, or 3,072 dimensions according to your quality, storage, and retrieval-latency tradeoff. Persist the model ID and requested dimensionality with the index, and use a compatible vector size for every upsert and query.

MRL means a high-dimensional vector can be truncated to a smaller prefix when a retrieval system requires it. Prefer requesting the target dimension from the API. If you manually truncate vectors, apply the same operation to documents and queries, and normalize as described below.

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

### Chunking and vector operations

Chunk on semantic boundaries such as headings, paragraphs, or code blocks. Preserve source metadata with every chunk. Tune chunk size, overlap, and result count with representative queries; do not embed a whole large document as one vector unless it is naturally a short unit.

Use your vector database's native nearest-neighbor operations rather than implementing similarity search over Python or JavaScript lists. Raw `gemini-embedding-2` vectors are unit-normalized, so cosine similarity and dot product give the same ranking. Use the database metric appropriate for your index. If you manually truncate a vector, L2-normalize both stored documents and queries after truncation; API-requested `gemini-embedding-2` dimensions are already normalized, whereas `gemini-embedding-001` requires manual L2 normalization for dimensions below 3,072.

### Minimal embedding calls

Keep vector IDs and source metadata with the vectors in your database. Fetch only the text and citation fields for the top results that you send to the generation model.

```python
from google import genai
from google.genai import types

client = genai.Client()
response = client.models.embed_content(
    model="gemini-embedding-2",
    contents="task: search result | query: credential rotation policy",
    config=types.EmbedContentConfig(output_dimensionality=1536),
)
query_vector = response.embeddings[0].values
```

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

### Batch safely

`gemini-embedding-001` can return individual vectors for a list of strings. `gemini-embedding-2` aggregates multiple supplied inputs into one embedding, so do not assume a list produces one vector per item. Embed Embeddings 2 chunks individually, use controlled parallelism, or use the Batch API for large offline corpora. Preserve input-to-vector IDs, retry transient failures, and keep ingestion idempotent.

## File Search

File Search is the managed RAG option: create a store, import files, and attach it as an Interaction tool. It returns sources as `file_citation` annotations on `model_output` content. Read [the File Search reference](references/file_search.md) when implementing File Search; it contains the Python and TypeScript flows for uploading files, polling operations, metadata filtering, citations, and follow-up turns.

## Common pitfalls

- **Mixed embedding spaces:** never insert vectors from different models or incompatible dimensions into one index.
- **Wrong retrieval convention:** use a consistent query/document prompt format for Embeddings 2 and the correct query/document `task_type` pair for Embeddings 001.
- **Incorrect batching assumption:** do not map Embeddings 2 response vectors positionally to a list of chunks without checking the request semantics.
- **Manual truncation without normalization:** re-normalize truncated document and query vectors before using a dot-product or cosine index.
- **Missing File Search tool on follow-up turns:** re-specify the tool, store names, and metadata filter with `previous_interaction_id`.
