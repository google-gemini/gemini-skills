# File Search reference

Before implementing File Search, fetch the current [File Search documentation](https://aistudio.google.com/docs/file-search.md). It is the authority for supported files, models, limits, pricing, and SDK signatures.

Use `google-genai` for Python and `@google/genai` for JavaScript and TypeScript.

## Create a store, upload a PDF, and query it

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
    file="policies/credential-policy.pdf",
    file_search_store_name=store.name,
    config={"display_name": "Credential policy"},
)
while not operation.done:
    time.sleep(5)
    operation = client.operations.get(operation)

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

The TypeScript flow uses the equivalent APIs and polls with the complete operation object:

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
  file: "policies/credential-policy.pdf",
  fileSearchStoreName: store.name,
  config: { displayName: "Credential policy" },
});
while (!operation.done) {
  await new Promise((resolve) => setTimeout(resolve, 5_000));
  operation = await ai.operations.get({ operation });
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
    if (content.type !== "text") continue;
    for (const annotation of content.annotations || []) {
      if (annotation.type === "file_citation") {
        console.log(annotation.file_name, annotation.source);
      }
    }
  }
}
```

## Import files with metadata and filter retrieval

Upload a file through the Files API first when you need metadata or reuse the upload, then import it into the store. Metadata keys are application-defined and support string and numeric values. Poll the import operation before querying.

```python
sample_file = client.files.upload(file="policies/credential-policy.pdf")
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
while not operation.done:
    time.sleep(5)
    operation = client.operations.get(operation)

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

Each `file_citation` annotation on `model_output` content contains the file name, document URI, source excerpt, and custom metadata. Render citations from those fields rather than inferring a source from answer text.

## Follow-up turns

`previous_interaction_id` carries conversational state, but tool configuration is scoped to each `interactions.create` request. Re-specify the File Search tool, store names, and metadata filter on every turn that should use it:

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
