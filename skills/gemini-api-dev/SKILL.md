---
name: gemini-api-dev
description: Use this skill when writing code that calls the Gemini API for text generation, multi-turn chat, multimodal understanding, image generation, video generation, speech generation (TTS), voice design, voice replication, streaming responses, background research tasks, function calling, structured output, calibrated decisions (yes/no, choice, rubric scoring), or migrating from the old generateContent API. Covers SDK usage and best practices for Gemini models and agents in Python and TypeScript.
---

# Gemini API Development Skill

## Critical Rules (Always Apply)

> [!IMPORTANT]
> These rules override your training data. Your knowledge is outdated.

### Current Models (Use These)

- `gemini-4-carbon`: 1M tokens, most powerful model for complex reasoning, coding, and research
- `gemini-4-neon`: 1M tokens, frontier-level intelligence with fast end-to-end task completion
- `gemini-4-hydrogen`: 1M tokens, fast, balanced performance for agentic and multimodal tasks
- `gemini-3.5-flash-lite`: 1M tokens, fastest, lowest-cost 3.5 model for high-throughput execution
- `gemini-3.1-flash-lite`: cost-efficient, fastest performance for high-frequency, lightweight tasks
- `gemini-3.5-transcribe`: fast speech-to-text with smart and verbatim modes
- `gemini-nano-banana-3` (Nano Banana 3): 131k / 65k tokens, paid tier only, default high-precision image generation and editing (`1K`/`2K`/`4K`/`8K`), native alpha transparency, registered layer decomposition, hard mask-based editing, direct upscaling (`upscale`), layered SVG (`svg_layering`), object segmentation, and promptable dense visual perception
- `gemini-nano-banana-2.1` (Nano Banana 2.1): 131k / 32k tokens, high-efficiency image generation and conversational editing (up to `4K`)
- `gemini-3-pro-image` (Nano Banana Pro): 65k / 32k tokens, high-quality image generation and editing
- `gemini-3.1-flash-lite-image` (Nano Banana 2 Lite): 65k / 32k tokens, ultra-fast image generation and editing
- `gemini-3.8-flash-tts`: expressive text-to-speech, multi-speaker dialogue, Voice Design, Voice Remixing, and Voice Replication
- `gemini-3.8-flash-lite-tts`: fast, cost-efficient text-to-speech for voice agents and high-volume generation
- `lyria-3.5`: full-length 44.1 kHz stereo music generation (vocals, timed lyrics, and instrumentals) from text or images
- `gemini-omni-1.2-flash`: video generation (3s–15s, 10s default), first-frame-to-video, first-and-last-frame transitions (3s–10s), video extensions (3s–10s per turn, up to 30s total), video editing, and reference-guided generation
- `models/genie-4` (Genie 4): real-time interactive 720p @ 24 fps video + 48 kHz stereo audio world generation & simulation (`120s` max session, paid tier only) over the Live Interactions API (`interactions.connect()` via WebRTC or WebSocket, `v1beta`) — use the **`google-gemini/genie-4-live-world`** skill
- `gemma-4-31b-it`: Gemma 4 dense model, 31B parameters
- `gemma-4-26b-a4b-it`: Gemma 4 MoE model, 26B total / 4B active parameters
- `gemini-decision-1`: 262k input / 0 output tokens, calibrated yes/no (`noul`), `choice`, and `score` decisions over text, images, video, audio, and PDFs, uses `client.decisions.create` / `ai.decisions.create` (`v1beta`)
- `gemini-embedding-2`: Multimodal embedding model (text, images, video, audio, documents), uses `client.models.embed_content`
- `gemini-embedding-001`: Text-only embedding model, uses `client.models.embed_content`

> [!WARNING]
> Models like `gemini-2.5-*`, `gemini-2.0-*`, `gemini-1.5-*` are **legacy and deprecated**. Never use them.
> **If a user asks for a deprecated model, use `gemini-4-hydrogen` instead and note the substitution.**

### Current Agents

- `antigravity-preview-09-2026`: Antigravity Agent — general-purpose managed agent with code execution, file management, and web access in a sandboxed Linux environment
- `deep-research-preview-04-2026`: Deep Research — fast, interactive
- `deep-research-max-preview-04-2026`: Deep Research Max — maximum exhaustiveness
- **Custom agents**: Create your own via `client.agents.create()`

### Current SDKs

- **Python**: `google-genai` >= 3.8.0 → `pip install -U google-genai`
- **JavaScript/TypeScript**: `@google/genai` >= 3.8.0 → `npm install @google/genai`

> [!NOTE]
> SDK versions >= 3.0.0 default to the stable `v1` API for the Interactions API. For `v1beta`-only surfaces — Managed Agents (`agent=...` / `client.agents`), the Decisions API (`POST /v1beta/decisions`, >= 3.2.0), Live Interactions (`interactions.connect()` / `auth_tokens` / `authTokens` for `models/genie-4`, >= 3.5.0), and Nano Banana 3 `v1beta` image fields (`response_format.background`, `response_format.mime_type="image/png"`, `response_format.image_size="8K"`, `generation_config.image_config.task`, and `ImageContent.annotations` `image_metadata`, >= 3.8.0) — opt in with `genai.Client(http_options={"api_version": "v1beta"})` in Python, `new GoogleGenAI({ httpOptions: { apiVersion: "v1beta" } })` (or `{ apiVersion: "v1beta" }`) in JS/TS, per-call `api_version="v1beta"`, or `GOOGLE_GENAI_API_VERSION=beta`.
> SDK versions >= 2.0.0 automatically use the new steps schema and do not support the legacy schema.
> Legacy SDKs `google-generativeai` (Python) and `@google/generative-ai` (JS) are **deprecated**. Never use them.

## Important Additional Notes

- **Before writing any code**, you MUST fetch the relevant documentation page from the list below that matches the user's task. The examples in this skill are minimal, the hosted docs contain the full API surface, parameters, and edge cases.
- Interactions are **stored by default** (store=True in Python, store: true in TypeScript). Paid tier retains for 55 days, free tier for 1 day.
- Set store=False / store: false to opt out, but this disables previous_interaction_id and background=True / background: true.
- `tools`, `system_instruction`, and `generation_config` are **interaction-scoped**, re-specify them each turn.
- **Managed agents** require `v1beta` and `environment="remote"` (or an environment ID / config object) to provision a sandbox.
- **Decisions API** (`gemini-decision-1`) requires `v1beta` (`client.decisions.create` / `ai.decisions.create`); use it for closed-ended yes/no, choice, and rubric scoring instead of `response_format`.
- **Interactive world simulation (`models/genie-4`)**: Requires `v1beta`, a Paid tier API key, and SDKs >= 3.5.0 (`interactions.connect()` over WebRTC in browsers or WebSocket in Python/Node.js; always call `complete()` to stop billing). Use the **`google-gemini/genie-4-live-world`** skill.
- **Image generation & editing (`gemini-nano-banana-3`)**: Paid tier only (`1K` default, `2K`, `4K`, `8K`; no `512`). `thinking_level` supports `"minimal"`, `"medium"` (default), and `"high"` (`"low"` returns `400 INVALID_ARGUMENT`; `"svg_layering"` uses `"medium"` or `"high"`). Omit `max_output_tokens` (unsupported on Nano Banana models). Core `1K`/`2K`/`4K` generation and editing work on default `v1`, while `response_format.background`, `mime_type="image/png"`, `image_size="8K"`, `generation_config.image_config.task` (`"upscale"` / `"svg_layering"`), and hard-mask `image_metadata` annotations require `v1beta` and SDKs >= 3.8.0. Set client timeouts >= `300_000` ms (`300s`) for `4K`/`8K`, layered SVG, or multi-layer decomposition.
- **Migrating from `generateContent`**: Read `references/migration.md` for the scoping, checklist, and before/after code examples. Always confirm scope with the user before editing.
- **Model upgrades**: Drop-in, swap the model string. Deprecated models (`gemini-2.0-*`, `gemini-1.5-*`) must be replaced, see `references/migration.md`.
- **Migrating to Gemini 4 Hydrogen, Gemini 4 Neon, Gemini 4 Carbon, or Gemini 3.5 Flash-Lite**: Read `references/migration.md` for the scoping and checklist.
- **Migrating to Gemini 3.8 TTS (`gemini-3.8-flash-tts` / `gemini-3.8-flash-lite-tts`)**: Read `references/migration.md` for breaking changes from `gemini-3.1-flash-tts-preview` (`speech_metadata` annotations, inline vocal tags, default WAV `audio/wav` unary output vs `audio/l16` streaming output, and Voice Design personas).
- **Migrating to Nano Banana 3 (`gemini-nano-banana-3`)**: Read `references/migration.md` for upgrading from older Nano Banana / Imagen models (`gemini-nano-banana-2.1` remains active with no shutdown date), `v1beta` opt-in rules for new image fields, `thinking_level` constraints, and omitting `max_output_tokens`.
- **Migrating to Gemini Omni 1.2 Flash (`gemini-omni-1.2-flash`)**: Read `references/migration.md` for upgrading from `gemini-omni-1.1-flash` (`3s`–`15s` durations, `3s`–`10s` two-frame keyframe and per-turn extension cap up to `30s` total, natural-language media binding without deprecated `<FIRST_FRAME>` / `<IMAGE_REF_*>` tags, and reference media rules: up to 6 reference images across generation, editing, and extension including `15s` clips, while only reference videos are restricted to new video generation with max 1 reference video on `11s`–`15s` clips and up to 3 on `3s`–`10s` clips).

## Quick Start

### Python
```python
from google import genai

client = genai.Client()

interaction = client.interactions.create(
    model="gemini-4-hydrogen",
    input="Tell me a short joke about programming."
)
print(interaction.output_text)
```

### JavaScript/TypeScript
```typescript
import { GoogleGenAI } from "@google/genai";

const client = new GoogleGenAI({});

const interaction = await client.interactions.create({
    model: "gemini-4-hydrogen",
    input: "Tell me a short joke about programming.",
});
console.log(interaction.output_text);
```

## Response Helpers

The SDK provides convenience properties on the `Interaction` response object to simplify common access patterns:

| Property | Type | Description |
|---|---|---|
| `output_text` | `string \| null` | The last consecutive run of text from the trailing `model_output` steps. Returns the combined text when the model's final output contains multiple text parts. |
| `output_image` | `Image \| null` | The last image generated by the model in the current response. Returns an object with `data` (base64) and `mime_type`. |
| `output_audio` | `Audio \| null` | The last audio generated by the model in the current response. Returns an object with `data` (base64) and `mime_type`. |

## Stateful Conversation

### Python
```python
interaction1 = client.interactions.create(
    model="gemini-4-hydrogen",
    input="Hi, my name is Phil."
)
# Second turn — server remembers context
interaction2 = client.interactions.create(
    model="gemini-4-hydrogen",
    input="What is my name?",
    previous_interaction_id=interaction1.id
)
print(interaction2.output_text)
```

### JavaScript/TypeScript
```typescript
const interaction1 = await client.interactions.create({
    model: "gemini-4-hydrogen",
    input: "Hi, my name is Phil.",
});
const interaction2 = await client.interactions.create({
    model: "gemini-4-hydrogen",
    input: "What is my name?",
    previous_interaction_id: interaction1.id,
});
console.log(interaction2.output_text);
```

## Deep Research Agent

Use `deep-research-preview-04-2026` for fast research or `deep-research-max-preview-04-2026` for maximum exhaustiveness. Agents require `v1beta` and `background=True`.

### Python
```python
import time
from google import genai

client = genai.Client(http_options={"api_version": "v1beta"})

interaction = client.interactions.create(
    agent="deep-research-preview-04-2026",
    input="Research the history of Google TPUs.",
    background=True
)
while True:
    interaction = client.interactions.get(interaction.id)
    if interaction.status == "completed":
        print(interaction.output_text)
        break
    elif interaction.status == "failed":
        print(f"Failed: {interaction.error}")
        break
    time.sleep(10)
```

### JavaScript/TypeScript
```typescript
import { GoogleGenAI } from "@google/genai";

const client = new GoogleGenAI({ apiVersion: "v1beta" });

// Start background research
const initialInteraction = await client.interactions.create({
    agent: "deep-research-preview-04-2026",
    input: "Research the history of Google TPUs.",
    background: true,
});

// Poll for results
while (true) {
    const interaction = await client.interactions.get(initialInteraction.id);
    if (interaction.status === "completed") {
        console.log(interaction.output_text);
        break;
    } else if (["failed", "cancelled"].includes(interaction.status)) {
        console.log(`Failed: ${interaction.status}`);
        break;
    }
    await new Promise(resolve => setTimeout(resolve, 10000));
}
```

Advanced features: collaborative planning, native visualization, MCP integration, file search, multimodal inputs. See [Deep Research docs](https://aistudio.google.com/docs/deep-research.md).

## Managed Agents

Managed agents run inside a sandboxed Linux environment hosted by Google (`v1beta`). Fetch the [Managed Agents Quickstart](https://aistudio.google.com/docs/managed-agents-quickstart.md) before writing agent code.

### Antigravity Agent

The Antigravity agent (`antigravity-preview-09-2026`) is the general-purpose managed agent. It can execute code (Bash, Python, Node.js), manage files, browse the web, and use Google Search. It uses `gemini-4-hydrogen` by default and also supports `gemini-4-neon` and `gemini-4-carbon` via `agent_config={"type": "antigravity", "model": "gemini-4-neon"}` (or `"gemini-4-carbon"`). See [Antigravity Agent docs](https://aistudio.google.com/docs/antigravity-agent.md) for capabilities, tools, multimodal input, and pricing.

#### Python
```python
from google import genai

client = genai.Client(http_options={"api_version": "v1beta"})

interaction = client.interactions.create(
    agent="antigravity-preview-09-2026",
    input="Write a Python script that generates the first 20 Fibonacci numbers and saves them to fibonacci.txt. Then read the file and print its contents.",
    environment="remote",
)

print(f"Environment ID: {interaction.environment_id}")
print(interaction.output_text)
```

#### JavaScript/TypeScript
```typescript
import { GoogleGenAI } from "@google/genai";

const client = new GoogleGenAI({ apiVersion: "v1beta" });

const interaction = await client.interactions.create({
    agent: "antigravity-preview-09-2026",
    input: "Write a Python script that generates the first 20 Fibonacci numbers and saves them to fibonacci.txt. Then read the file and print its contents.",
    environment: "remote",
});

console.log(`Environment ID: ${interaction.environment_id}`);
console.log(interaction.output_text);
```

### Custom Agents

See [Building Custom Agents docs](https://aistudio.google.com/docs/custom-agents.md).

#### Python
```python
agent = client.agents.create(
    id="code-reviewer",
    base_agent="antigravity-preview-09-2026",
    system_instruction="You are a senior code reviewer. Check every file for bugs, style issues, and security vulnerabilities.",
    base_environment={
        "type": "remote",
        "sources": [
            {
                "type": "repository",
                "source": "https://github.com/my-org/backend",
                "target": "/workspace/repo",
            }
        ],
    },
)

# Invoke — each call forks the base environment
result = client.interactions.create(
    agent="code-reviewer",
    input="Review the latest changes in /workspace/repo/src.",
    environment="remote",
)
print(result.output_text)
```

#### JavaScript/TypeScript
```typescript
const agent = await client.agents.create({
    id: "code-reviewer",
    base_agent: "antigravity-preview-09-2026",
    system_instruction: "You are a senior code reviewer. Check every file for bugs, style issues, and security vulnerabilities.",
    base_environment: {
        type: "remote",
        sources: [
            {
                type: "repository",
                source: "https://github.com/my-org/backend",
                target: "/workspace/repo",
            }
        ],
    },
});

const result = await client.interactions.create({
    agent: "code-reviewer",
    input: "Review the latest changes in /workspace/repo/src.",
    environment: "remote",
});
console.log(result.output_text);
```

Manage agents with `client.agents.list()`, `client.agents.get(id=...)`, and `client.agents.delete(id=...)`.

## Streaming

Set `stream=True` to receive incremental server-sent events. Each stream follows: `interaction.created` → (`step.start` → `step.delta`(s) → `step.stop`)+ → `interaction.completed`.

### Python
```python
for event in client.interactions.create(
    model="gemini-4-hydrogen",
    input="Explain quantum entanglement in simple terms.",
    stream=True,
):
    if event.event_type == "step.delta":
        if event.delta.type == "text":
            print(event.delta.text, end="", flush=True)
    elif event.event_type == "interaction.completed":
        print(f"\n\nTotal Tokens: {event.interaction.usage.total_tokens}")
```

### JavaScript/TypeScript
```typescript
const stream = await client.interactions.create({
    model: "gemini-4-hydrogen",
    input: "Explain quantum entanglement in simple terms.",
    stream: true,
});
for await (const event of stream) {
    if (event.event_type === "step.delta") {
        if (event.delta.type === "text") {
            process.stdout.write(event.delta.text);
        }
    } else if (event.event_type === "interaction.completed") {
        console.log(`\n\nTotal Tokens: ${event.interaction?.usage?.total_tokens}`);
    }
}
```

For streaming with tools, thinking, agents, and image generation see the full [Streaming guide](https://aistudio.google.com/docs/streaming.md).

## Decisions API

Evaluates 1 to 1,000 independent questions (`noul` yes/no, `choice` single-select, `score` ordered rubric) over shared input (text, image, audio, video, PDF) in one pass with `gemini-decision-1`, returning calibrated probabilities, `confidence`, and 0 output tokens. Fetch the [Decisions API guide](https://aistudio.google.com/docs/decisions-api.md) and [Gemini Decision 1 model page](https://aistudio.google.com/docs/models/gemini-decision-1.md) before writing code.

### Python
```python
from google import genai

client = genai.Client(http_options={"api_version": "v1beta"})

result = client.decisions.create(
    model="gemini-decision-1",
    input="The blue mug I ordered on Monday arrived cracked on Wednesday.",
    questions={
        "is_damaged": {
            "type": "noul",
            "instructions": "Did the item arrive damaged?",
        },
    },
)

answer = result.answers["is_damaged"]
print(f"P(yes)={answer.noul:.2f} confidence={answer.confidence:.2f}")
```

### JavaScript/TypeScript
```typescript
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiVersion: "v1beta" });

const result = await ai.decisions.create({
    model: "gemini-decision-1",
    input: "The blue mug I ordered on Monday arrived cracked on Wednesday.",
    questions: {
        is_damaged: {
            type: "noul",
            instructions: "Did the item arrive damaged?",
        },
    },
});

const answer = result.answers?.is_damaged;
if (answer?.type === "noul") {
    console.log(`P(yes)=${answer.noul} confidence=${answer.confidence}`);
}
```

See the [Decisions API guide](https://aistudio.google.com/docs/decisions-api.md) for `choice` (`criteria` map) and `score` (`criteria` array) schemas, multimodal input blocks, REST (`POST /v1beta/decisions`), and calibration rules.

## Image Generation & Editing (Nano Banana 3)

Use `gemini-nano-banana-3` (paid tier only; `1K` default, `2K`, `4K`, `8K`; up to 14 reference images; Google Web and Image Search grounding). Core `1K`/`2K`/`4K` generation and editing work on default `v1`, while the five new fields below require **`v1beta`** (`http_options={"api_version": "v1beta"}` / `httpOptions: { apiVersion: "v1beta" }`) and SDKs **>= 3.8.0**:

- **`response_format.background`**: `"auto"` (default), `"transparent"` (forces RGBA PNG; pairing with `"image/jpeg"` returns `400`), or `"opaque"`.
- **`response_format.mime_type="image/png"`** & **`response_format.image_size="8K"`**: Lossless PNG output and `8K` generation (`10880x6120` at `16:9`).
- **`generation_config.image_config={"task": "upscale" | "svg_layering"}`**:
  - `"upscale"`: Direct upscaling of 1–14 images to `"2K"`, `"4K"`, or `"8K"` (pass image-only inputs with no text prompt and omit `aspect_ratio`; `"8K"` requires a `>= 2K` input; no tools).
  - `"svg_layering"`: Single-turn generation (no `previous_interaction_id`, no tools; `thinking_level` `"medium"` or `"high"`) returning both a self-contained layered `image/svg+xml` (editable `<text>` and `<g>` groups) and a flattened PNG preview in `interaction.steps`.
- **Hard mask-based editing (`ImageContent.annotations`)**: Tag the input image with `{"type": "image_metadata", "reference_type": "base_image"}` and a matching-dimension lossless PNG mask with `"reference_type": "mask"` (white pixels `> 127` edit; black pixels stay preserved).
- **Layer decomposition & object extraction**: Split an image into 3–6 full-canvas PNG layers in one call by leaving `response_format.background` unset or `"auto"` (keeps Layer 0 opaque while foreground Layers 1–N are transparent RGBA PNGs), setting `mime_type="image/png"`, matching source `aspect_ratio`, using `thinking_level="high"`, and instructing the model not to re-center or crop. For single or multi-object cutouts, set `background="transparent"` and threshold sparse empty pixels at `alpha < 16`.
- **Promptable dense visual perception**: Generate pixel-aligned RGB maps for dense instance segmentation, steerable monocular metric depth, and 3D surface normals (request `mime_type="image/png"` on `v1beta` to avoid JPEG artifacts; use `thinking_level="high"` for crowded scenes). See [Visual Perception with Nano Banana 3](https://aistudio.google.com/learn/visual-perception-with-nano-banana-3).

### Python
```python
import base64
from google import genai

# Opt in to v1beta for background, image/png, 8K, image_config.task, and image_metadata masks
client = genai.Client(http_options={"api_version": "v1beta", "timeout": 300_000})

# 1. Native alpha transparency (or set image_size="8K")
icon = client.interactions.create(
    model="gemini-nano-banana-3",
    input="A brass steampunk compass game icon with crisp edges and no drop shadow.",
    response_modalities=["text", "image"],
    generation_config={"thinking_level": "medium"},
    response_format={
        "type": "image",
        "background": "transparent",
        "mime_type": "image/png",
        "aspect_ratio": "1:1",
        "image_size": "2K",
    },
)
with open("compass.png", "wb") as f:
    f.write(base64.b64decode(icon.output_image.data))

# 2. Hard mask-based editing (lossless PNG mask matching base_image dimensions)
with open("base.png", "rb") as f:
    base_b64 = base64.b64encode(f.read()).decode("utf-8")
with open("mask.png", "rb") as f:
    mask_b64 = base64.b64encode(f.read()).decode("utf-8")

masked = client.interactions.create(
    model="gemini-nano-banana-3",
    input=[
        {
            "type": "image",
            "mime_type": "image/png",
            "data": base_b64,
            "annotations": [{"type": "image_metadata", "reference_type": "base_image"}],
        },
        {
            "type": "image",
            "mime_type": "image/png",
            "data": mask_b64,
            "annotations": [{"type": "image_metadata", "reference_type": "mask"}],
        },
        {"type": "text", "text": "Replace the masked area with a matte terracotta mug."},
    ],
    response_modalities=["image"],
    response_format={"type": "image", "mime_type": "image/png", "image_size": "2K"},
)

# 3. Direct upscaling (image-only input, omit aspect_ratio) or layered SVG ("svg_layering")
upscaled = client.interactions.create(
    model="gemini-nano-banana-3",
    input=[{"type": "image", "mime_type": "image/png", "data": base_b64}],
    response_modalities=["image"],
    generation_config={"image_config": {"task": "upscale"}},
    response_format={"type": "image", "image_size": "4K", "mime_type": "image/png"},
)
```

### JavaScript/TypeScript
```typescript
import { writeFileSync } from "node:fs";
import { GoogleGenAI } from "@google/genai";

// Opt in to v1beta for background, image/png, 8K, image_config.task, and image_metadata masks
const ai = new GoogleGenAI({
    httpOptions: { apiVersion: "v1beta", timeout: 300_000 },
});

// 1. Native alpha transparency (or set image_size: "8K")
const icon = await ai.interactions.create({
    model: "gemini-nano-banana-3",
    input: "A brass steampunk compass game icon with crisp edges and no drop shadow.",
    response_modalities: ["text", "image"],
    generation_config: { thinking_level: "medium" },
    response_format: {
        type: "image",
        background: "transparent",
        mime_type: "image/png",
        aspect_ratio: "1:1",
        image_size: "2K",
    },
});
if (icon.output_image?.data) {
    writeFileSync("compass.png", Buffer.from(icon.output_image.data, "base64"));
}

// 2. Layered SVG (single-turn only; returns image/svg+xml + flattened PNG in steps)
const svgResp = await ai.interactions.create({
    model: "gemini-nano-banana-3",
    input: "Minimalist mid-century modern jazz festival poster titled 'PARIS JAZZ 2026'.",
    response_modalities: ["text", "image"],
    generation_config: {
        image_config: { task: "svg_layering" },
        thinking_level: "medium",
    },
    response_format: { type: "image", aspect_ratio: "3:4", image_size: "2K" },
});
for (const step of svgResp.steps ?? []) {
    if (step.type !== "model_output") continue;
    for (const item of step.content ?? []) {
        if (item.type === "image" && item.data) {
            const out = String(item.mime_type ?? "").includes("svg")
                ? "poster.svg"
                : "poster_preview.png";
            writeFileSync(out, Buffer.from(item.data, "base64"));
        }
    }
}
```

Fetch the [Image Generation guide](https://aistudio.google.com/docs/image-generation.md), [Nano Banana 3 model page](https://aistudio.google.com/docs/models/gemini-nano-banana-3.md), and [Image Understanding guide](https://aistudio.google.com/docs/image-understanding.md) before writing production image code.

## Documentation Pages

**You MUST fetch the matching page below before writing code.** These hosted docs are the source of truth for parameters, types, and edge cases — do not rely solely on the examples above.

**Core Documentation:**
- [Interactions API Overview](https://aistudio.google.com/docs/interactions-overview.md)
- [Quickstart](https://aistudio.google.com/docs/get-started.md)
- [Text Generation](https://aistudio.google.com/docs/text-generation.md)
- [Streaming](https://aistudio.google.com/docs/streaming.md)
- [Tokens](https://aistudio.google.com/docs/tokens.md)
- [API Keys](https://aistudio.google.com/docs/api-key.md)
- [API Versions](https://aistudio.google.com/docs/api-versions.md)

**Tools & Function Calling:**
- [Function Calling](https://aistudio.google.com/docs/function-calling.md)
- [Google Search](https://aistudio.google.com/docs/google-search.md)
- [Code Execution](https://aistudio.google.com/docs/code-execution.md)
- [URL Context](https://aistudio.google.com/docs/url-context.md)
- [File Search](https://aistudio.google.com/docs/file-search.md)
- [Tool Combination](https://aistudio.google.com/docs/tool-combination.md)
- [Computer Use](https://aistudio.google.com/docs/computer-use.md)
- [Maps Grounding](https://aistudio.google.com/docs/maps-grounding.md)

**Generation & Output:**
- [Structured Output](https://aistudio.google.com/docs/structured-output.md)
- [Decisions API](https://aistudio.google.com/docs/decisions-api.md)
- [Gemini Decision 1 Model](https://aistudio.google.com/docs/models/gemini-decision-1.md)
- [Thinking](https://aistudio.google.com/docs/thinking.md)
- [Thought Signatures](https://aistudio.google.com/docs/thought-signatures.md)
- [Image Generation](https://aistudio.google.com/docs/image-generation.md)
- [Nano Banana 3 Model](https://aistudio.google.com/docs/models/gemini-nano-banana-3.md)
- [Visual Perception with Nano Banana 3](https://aistudio.google.com/learn/visual-perception-with-nano-banana-3)
- [Image Understanding](https://aistudio.google.com/docs/image-understanding.md)
- [Video Generation & Editing (Omni Flash)](https://aistudio.google.com/docs/omni.md)
- [Interactive Worlds (Genie 4)](https://aistudio.google.com/docs/genie.md)
- [Genie 4 Model Card](https://aistudio.google.com/docs/models/genie-4.md)
- [Genie 4 Prompting & Controls Guide](https://aistudio.google.com/docs/genie-prompting.md)
- [Speech Generation (TTS)](https://aistudio.google.com/docs/speech-generation.md)
- [Voice Design](https://aistudio.google.com/docs/voice-design.md)
- [Voice Remixing](https://aistudio.google.com/docs/voice-remixing.md)
- [Voice Replication](https://aistudio.google.com/docs/voice-replication.md)
- [Music Generation](https://aistudio.google.com/docs/music-generation.md)
- [Embeddings](https://aistudio.google.com/docs/embeddings.md)

**Multimodal Understanding:**
- [Audio](https://aistudio.google.com/docs/audio.md)
- [Audio Transcription](https://aistudio.google.com/docs/transcribe.md)
- [Video Understanding](https://aistudio.google.com/docs/video-understanding.md)
- [Document Processing](https://aistudio.google.com/docs/document-processing.md)

**Files & Context:**
- [Files](https://aistudio.google.com/docs/files.md)
- [File Input Methods](https://aistudio.google.com/docs/file-input-methods.md)
- [Long Context](https://aistudio.google.com/docs/long-context.md)
- [Caching](https://aistudio.google.com/docs/caching.md)
- [Media Resolution](https://aistudio.google.com/docs/media-resolution.md)

**Agents:**
- [Agents Overview](https://aistudio.google.com/docs/agents.md)
- [Managed Agents Quickstart](https://aistudio.google.com/docs/managed-agents-quickstart.md)
- [Antigravity Agent](https://aistudio.google.com/docs/antigravity-agent.md)
- [Agent Environments](https://aistudio.google.com/docs/agent-environment.md)
- [Agent Hooks](https://aistudio.google.com/docs/agent-hooks.md)
- [Agent Credentials](https://aistudio.google.com/docs/agent-credentials.md)
- [Building Custom Agents](https://aistudio.google.com/docs/custom-agents.md)
- [Deep Research](https://aistudio.google.com/docs/deep-research.md)

**Advanced Features:**
- [Latest Gemini Models](https://aistudio.google.com/docs/latest-model.md)
- [What's New in Gemini 4 Hydrogen](https://aistudio.google.com/docs/whats-new-gemini-4-hydrogen.md)
- [What's New in Gemini 4 Neon](https://aistudio.google.com/docs/whats-new-gemini-4-neon.md)
- [What's New in Gemini 4 Carbon](https://aistudio.google.com/docs/whats-new-gemini-4-carbon.md)
- [Long Decode](https://aistudio.google.com/docs/long-decode.md)
- [Background Execution](https://aistudio.google.com/docs/background-execution.md)
- [Flex Inference](https://aistudio.google.com/docs/flex-inference.md)
- [Priority Inference](https://aistudio.google.com/docs/priority-inference.md)

**API Reference:**
- [API Reference](https://aistudio.google.com/api-reference/interactions-api.md)
- [OpenAPI Spec](https://aistudio.google.com/api-reference/interactions.openapi.json)
- [May 2026 Breaking Changes Migration Guide](https://aistudio.google.com/docs/interactions-breaking-changes-may-2026.md)

## Data Model

An `Interaction` response contains `steps`, an array of typed step objects representing a structured timeline of the interaction turn.

### Step Types

**User steps:**
- `user_input`: User input (text, audio, multimodal). Contains `content` array.

**Model/server steps:**
- `model_output`: Final model generation. Contains `content` array with `text`, `image`, `audio`, etc.
- `thought`: Model reasoning/Chain of Thought. Has `signature` field (required) and optional `summary`.
- `function_call`: Tool call request (`id`, `name`, `arguments`).
- `function_result`: Tool result you send back (`call_id`, `name`, `result`).
- `google_search_call` / `google_search_result`: Google Search tool steps, can have a `signature` field.
- `code_execution_call` / `code_execution_result`: Code execution tool steps, can have a `signature` field.
- `url_context_call` / `url_context_result`: URL context tool steps, can have a `signature` field.
- `mcp_server_tool_call` / `mcp_server_tool_result`: Remote MCP tool steps.
- `file_search_call` / `file_search_result`: File search tool steps, can have a `signature` field.

### Content types (inside `content` array on `model_output` and `user_input` steps)
- `text`: Text content (`text` field, plus optional `annotations` such as `{"type": "speech_metadata", "speaker": "...", "style": "..."}` for TTS)
- `image`: Image content (`data`, `mime_type`, or `uri`, plus optional `annotations` such as `{"type": "image_metadata", "reference_type": "base_image" | "mask"}` for Nano Banana 3 hard masks on `v1beta`)
- `audio` / `document` / `video`: Media content with `data`, `mime_type`, or `uri`

### Streaming Event Types

| Event | Description |
|---|---|
| `interaction.created` | Interaction created; includes metadata. |
| `interaction.status_update` | Interaction-level status change. |
| `step.start` | A new step begins. Contains step `type` and initial metadata. |
| `step.delta` | Incremental data for the current step. Contains a typed `delta` object. |
| `step.stop` | The step is complete. Contains `index`. |
| `interaction.completed` | Interaction finished. Contains final `usage`. |

### Delta Types

| Delta Type | Parent Step | Description |
|---|---|---|
| `text` | `model_output` | Incremental text token. |
| `audio` | `model_output` | audio chunk (base64). |
| `image` | `model_output` | image chunk (base64). |
| `thought_summary` | `thought` | thinking summary text. |
| `thought_signature` | `thought` | Opaque signature for thought verification. |

**Status values:** `completed`, `in_progress`, `queued`, `requires_action`, `incomplete`, `failed`, `cancelled`

## Gemini Live API & Genie 4 Live World

For real-time, bidirectional audio/video/text streaming with the Gemini Live API (`gemini-4-live`, `gemini-4-live-translate`, and `gemini-3.5-transcribe-live`), install the **`google-gemini/gemini-live-api-dev`** skill. It covers WebSocket streaming, Proactive Video, mid-session context updates, voice activity detection, background reasoning, asynchronous function calling, session management, ephemeral tokens, and more.

For real-time interactive 3D/video world generation and simulation with **Genie 4** (`models/genie-4`) over Live Interactions (`interactions.connect()` via WebRTC or WebSocket), install the **`google-gemini/genie-4-live-world`** skill.
