---
name: gemini-api-dev
description: Use this skill when writing code that calls the Gemini API for text generation, multi-turn chat, multimodal understanding, image generation, video generation, music generation and editing, audio transcription (speech-to-text), speech generation (TTS), voice design, voice replication, streaming responses, background research tasks, function calling, structured output, calibrated decisions (yes/no, choice, rubric scoring), or migrating from the old generateContent API. Covers SDK usage and best practices for Gemini models and agents in Python and TypeScript.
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
- `gemini-transcribe-1`: dedicated speech-to-text (`v1beta`, up to 8h per request, 1M / 262k tokens) with smart/voice-editing and verbatim modes, 93 languages, custom vocabulary (up to 1,000 terms), word timestamps (up to 8h), and speaker diarization (up to 8 speakers, ≤15 min)
- `gemini-nano-banana-3` (Nano Banana 3): 131k / 65k tokens, paid tier only, default image generation, editing, and visual perception (up to `8K`, native transparency, layers, layered SVG, hard masks, upscaling)
- `gemini-nano-banana-2.1` (Nano Banana 2.1): 131k / 32k tokens, high-efficiency image generation and conversational editing (up to `4K`)
- `gemini-3-pro-image` (Nano Banana Pro): 65k / 32k tokens, high-quality image generation and editing
- `gemini-3.1-flash-lite-image` (Nano Banana 2 Lite): 65k / 32k tokens, ultra-fast image generation and editing
- `gemini-3.8-flash-tts`: expressive text-to-speech, multi-speaker dialogue, Voice Design, Voice Remixing, and Voice Replication
- `gemini-3.8-flash-lite-tts`: fast, cost-efficient text-to-speech for voice agents and high-volume generation
- `lyria-4`: paid tier only (`v1beta`, $0.10/song), 1M / 65k tokens, flagship 48 kHz stereo music generation and editing (~45s to 5 min, MP3 default or uncompressed WAV), purely instrumental audio references, multi-turn editing (`previous_interaction_id` / `Part.thought_signature`), localized inpainting, outpainting, and single-stem edits
- `lyria-3.5`: full-length 44.1 kHz stereo music generation (`v1beta`, up to ~3 min, $0.08/song) from text or image inputs (use for image-to-music)
- `lyria-3-clip-preview`: 30-second 44.1 kHz stereo music clips and loops (`v1beta`, $0.04/song) from text or image inputs
- `gemini-omni-1.2-flash`: video generation (3s–15s, 10s default), first-frame-to-video, first-and-last-frame transitions (3s–10s), video extensions (3s–10s per turn, up to 30s total), video editing, and reference-guided generation
- `models/genie-4` (Genie 4): real-time interactive 720p @ 24 fps video + 48 kHz stereo audio world generation & simulation (`120s` max session, paid tier only) over the Live Interactions API (`interactions.connect()` via WebRTC or WebSocket, `v1beta`) — use the **`google-gemini/genie-4-live-world`** skill
- `gemma-4-31b-it`: Gemma 4 dense model, 31B parameters
- `gemma-4-26b-a4b-it`: Gemma 4 MoE model, 26B total / 4B active parameters
- `gemini-decision-2`: 262k input / 0 output tokens ($0.10/1M input tokens, free tier available), calibrated yes/no (`noul`, full `[0, 1]` range), `choice`, and `score` (spread-aware `confidence`) decisions over text, images, video, audio, and PDFs, uses `client.decisions.create` / `ai.decisions.create` (`v1beta`)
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
> SDK versions >= 3.0.0 default to `v1` for the Interactions API. For `v1beta`-only features (Managed Agents, Decisions API, Audio Transcription / `gemini-transcribe-1`, Music Generation / `lyria-4` / `lyria-3.5` / `lyria-3-clip-preview`, Text-to-Speech / `gemini-3.8-flash-tts` / `gemini-3.8-flash-lite-tts` / `speechConfig`, Live Interactions / `gemini-live-1` / `gemini-live-duplex-1` / `models/genie-4` / `BidiGenerateContent`, and new Nano Banana 3 image fields), opt in with `http_options={"api_version": "v1beta"}` (Python), `{ httpOptions: { apiVersion: "v1beta" } }` (JS/TS), or `GOOGLE_GENAI_API_VERSION=beta`. Omitting `v1beta` on `google-genai >= 3.0.0` causes HTTP 404 for Lyria models and `400 INVALID_ARGUMENT` (`Unknown name 'speechConfig'`) for TTS.
> SDK versions >= 2.0.0 automatically use the new steps schema and do not support the legacy schema.
> Legacy SDKs `google-generativeai` (Python) and `@google/generative-ai` (JS) are **deprecated**. Never use them.

## Important Additional Notes

- **Before writing any code**, you MUST fetch the relevant documentation page from the list below that matches the user's task. The examples in this skill are minimal, the hosted docs contain the full API surface, parameters, and edge cases.
- Interactions are **stored by default** (store=True in Python, store: true in TypeScript). Paid tier retains for 55 days, free tier for 1 day.
- Set store=False / store: false to opt out, but this disables previous_interaction_id and background=True / background: true.
- `tools`, `system_instruction`, and `generation_config` are **interaction-scoped**, re-specify them each turn.
- **Managed agents** require `v1beta` and `environment="remote"` (or an environment ID / config object) to provision a sandbox.
- **Decisions API (`gemini-decision-2`)**: Requires `v1beta` (`client.decisions.create` / `ai.decisions.create`) with bare model ID `"gemini-decision-2"`. Evaluates 1 to 1,000 independent yes/no (`noul`, full `[0, 1]` range), `choice`, and `score` (spread-aware `confidence`) questions in one pass with 0 output tokens. Set `resolution` to `"ultra_high"` on `image` blocks only (`"low"` / `"medium"` / `"high"` on video and PDFs; omit on audio). No Batch API, caching, Flex, or Priority inference.
- **Interactive world simulation (`models/genie-4`)**: Requires `v1beta`, a Paid tier API key, and SDKs >= 3.5.0 (`interactions.connect()` over WebRTC in browsers or WebSocket in Python/Node.js; always call `complete()` to stop billing). Use the **`google-gemini/genie-4-live-world`** skill.
- **Audio transcription (`gemini-transcribe-1`)**: Requires `v1beta`. Supports up to 8 hours per request (use `background=True` + poll on Interactions for 1–8h recordings; only chunk into ≤15-min segments when speaker diarization is enabled), up to 93 languages, up to 1,000 `custom_vocabulary` terms (compatible with diarization and word timestamps), smart mode + `source_text` voice editing (up to 64 KiB; incompatible with timestamps/diarization), word timestamps (up to 8h, verbatim), and speaker diarization (up to 8 speakers, `spk:0`/`spk:1` labels, ≤15 min, verbatim). Fetch `transcribe.md` for full parameters.
- **Image generation & editing (`gemini-nano-banana-3`)**: Paid tier only (`1K`–`8K`; `thinking_level`: `"minimal"`, `"medium"` default, `"high"`; omit `max_output_tokens`). Opt in to `v1beta` (SDK >= 3.8.0) for `background`, `mime_type="image/png"`, `"8K"`, `image_config.task` (`"upscale"` / `"svg_layering"`), and hard-mask `annotations`; fetch `image-generation.md` for full parameters.
- **Music generation & editing (`lyria-4`)**: Requires `v1beta` (SDKs >= 3.0.0 default to `v1`, which returns 404). Paid tier only ($0.10/song), 48 kHz stereo MP3 (`audio/mpeg` default) or uncompressed WAV (`response_format={"type": "audio", "mime_type": "audio/wav"}`), ~45s to 5 min, set a generous client timeout (e.g. `300_000` ms). Accepts text and one purely instrumental WAV/MP3 reference (≥3s, up to ~5 min upload, ~30s style window; vocal/speech/humming uploads fail with `PROHIBITED_CONTENT`). Chain multi-turn edits, localized inpainting, outpainting, lyric changes, and single-stem edits (one stem per call) via `previous_interaction_id` (`store=True`) on Interactions or `Part.thought_signature` on `generateContent`; outputs embed SynthID + C2PA provenance. Does not support image inputs (use `lyria-3.5` or `lyria-3-clip-preview`), `system_instruction`, `thinking_config` (`thinking_level`/`thinking_budget`), Google Search/tools, Batch/Flex/Priority, caching, or Live API; `stream=True` buffers until completion and `usage_metadata` reports `0` output tokens. Fetch `music-generation.md` and `models/lyria-4.md` for full parameters.
- **Migrating from `generateContent`**: Read `references/migration.md` for the scoping, checklist, and before/after code examples. Always confirm scope with the user before editing.
- **Model upgrades**: Drop-in, swap the model string for most generative models. Deprecated models (`gemini-2.0-*`, `gemini-1.5-*`, `gemini-4-argon`) must be replaced, see `references/migration.md` (for retired `lyria-realtime-exp` and calibration changes in `gemini-decision-2`, see the dedicated migration bullets below).
- **Migrating to Gemini 4 Hydrogen, Gemini 4 Neon, Gemini 4 Carbon, or Gemini 3.5 Flash-Lite**: Read `references/migration.md` for the scoping and checklist.
- **Migrating to Gemini Decision 2 (`gemini-decision-2`)**: Read `references/migration.md` for upgrading from `gemini-decision-1` (full `[0, 1]` `noul` bounds, spread-aware `score` `confidence`, threshold recalibration, and image-only `ultra_high` media resolution).
- **Migrating to Lyria 4 (`lyria-4`)**: Read `references/migration.md` for upgrading from `lyria-3.5`, `lyria-3-pro-preview`, or retired `lyria-realtime-exp` (Live Music API shut down December 15, 2026), WAV output, instrumental-only audio references, and multi-turn editing rules.
- **Migrating to Gemini Transcribe 1 (`gemini-transcribe-1`)**: Read `references/migration.md` for upgrading from `gemini-3.5-transcribe`, the `mode` schema, `word_info` UTF-8 byte offsets, `generateContent` multi-part joining, and audio MIME rules.
- **Migrating to Gemini 3.8 TTS (`gemini-3.8-flash-tts` / `gemini-3.8-flash-lite-tts`)**: Read `references/migration.md` for breaking changes from `gemini-3.1-flash-tts-preview` (`speech_metadata` annotations, inline vocal tags, default WAV `audio/wav` unary output vs `audio/l16` streaming output, and Voice Design personas).
- **Migrating to Nano Banana 3 (`gemini-nano-banana-3`)**: Read `references/migration.md` for upgrading from older image models, `v1beta` opt-in rules, `thinking_level` constraints, and omitting `max_output_tokens`.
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

Evaluates 1 to 1,000 independent questions (`noul` yes/no, `choice` single-select, `score` ordered rubric) over shared input (text, image, audio, video, PDF) in one pass with `gemini-decision-2`, returning calibrated probabilities, `confidence`, and 0 output tokens. Fetch the [Decisions API guide](https://aistudio.google.com/docs/decisions-api.md) and [Gemini Decision 2 model page](https://aistudio.google.com/docs/models/gemini-decision-2.md) before writing code.

### Python
```python
from google import genai

client = genai.Client(http_options={"api_version": "v1beta"})

result = client.decisions.create(
    model="gemini-decision-2",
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
    model: "gemini-decision-2",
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

Key Decisions API rules:
- **`noul` range (`[0, 1]`)**: `gemini-decision-2` returns yes/no probabilities across the full `[0, 1]` range (for example, `0.004` or `0.997`, with `confidence` up to `1.0`). Avoid asserting `[0.01, 0.99]` bounds (which apply to `gemini-decision-1`).
- **`score` `confidence`**: `gemini-decision-2` returns spread-aware confidence from `0` to `1` reflecting how tightly predictions cluster around `score`. To read the highest single level probability, compute `max(answer.probabilities.values())` (Python) or `Math.max(...Object.values(answer.probabilities))` (JS/TS).
- **Media `resolution`**: Images support `"low"`, `"medium"`, `"high"`, or `"ultra_high"`; video and PDF blocks support `"low"`, `"medium"`, or `"high"` (`"ultra_high"` returns HTTP `400`); audio blocks omit `resolution`.

See the [Decisions API guide](https://aistudio.google.com/docs/decisions-api.md) (`#calibration-migration` for Decision 1 upgrades), [Gemini Decision 2 model page](https://aistudio.google.com/docs/models/gemini-decision-2.md), [Pricing](https://aistudio.google.com/docs/pricing#gemini-decision-2) (Free tier available; Paid tier $0.10 / 1M input tokens, $0 output tokens; no Batch API, caching, Flex, or Priority inference), and [Rate limits](https://aistudio.google.com/docs/rate-limits#gemini-decision-2).

## Image Generation & Editing (Nano Banana 3)

Use `gemini-nano-banana-3` with `v1beta` (`google-genai` / `@google/genai` >= 3.8.0) when using `background="transparent"`, `mime_type="image/png"`, `"8K"`, `image_config.task` (`"upscale"` / `"svg_layering"`), or hard-mask `annotations`:

### Python
```python
import base64
from google import genai

client = genai.Client(http_options={"api_version": "v1beta"})

interaction = client.interactions.create(
    model="gemini-nano-banana-3",
    input="A brass steampunk compass game icon with crisp edges and no drop shadow.",
    response_format={
        "type": "image",
        "background": "transparent",
        "mime_type": "image/png",
        "image_size": "2K",
    },
)
with open("compass.png", "wb") as f:
    f.write(base64.b64decode(interaction.output_image.data))
```

### JavaScript/TypeScript
```typescript
import { writeFileSync } from "node:fs";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ httpOptions: { apiVersion: "v1beta" } });

const interaction = await ai.interactions.create({
    model: "gemini-nano-banana-3",
    input: "A brass steampunk compass game icon with crisp edges and no drop shadow.",
    response_format: {
        type: "image",
        background: "transparent",
        mime_type: "image/png",
        image_size: "2K",
    },
});
if (interaction.output_image?.data) {
    writeFileSync("compass.png", Buffer.from(interaction.output_image.data, "base64"));
}
```

See the [Image Generation guide](https://aistudio.google.com/docs/image-generation.md), [Nano Banana 3 model page](https://aistudio.google.com/docs/models/gemini-nano-banana-3.md), and [Visual Perception guide](https://aistudio.google.com/learn/visual-perception-with-nano-banana-3) for hard masks, layer decomposition, layered SVG (`svg_layering`), direct upscaling (`upscale`), `8K`, and dense 3D perception.

## Audio Transcription (Gemini Transcribe 1)

Use `gemini-transcribe-1` with `v1beta` (`1,048,576` input / `262,144` output tokens, up to **8 hours** per single request for transcription and word-level timestamps; drop-in upgrade from `gemini-3.5-transcribe`). For 1–8 hour recordings on the Interactions API, pass `background=True` and poll `client.interactions.get(interaction.id)` until `status == "completed"` to avoid synchronous HTTP timeouts. Only split audio into ≤15-minute segments when speaker diarization is enabled.

### Python
```python
from google import genai

client = genai.Client(http_options={"api_version": "v1beta"})
audio_file = client.files.upload(file="meeting.mp3")

interaction = client.interactions.create(
    model="gemini-transcribe-1",
    input=[{"type": "audio", "uri": audio_file.uri, "mime_type": audio_file.mime_type}],
    generation_config={
        "transcription_config": {
            "mode": {
                "type": "verbatim",
                "timestamp_granularities": ["word"],
                "diarization_mode": "speaker",
            },
            "custom_vocabulary": ["Gemini", "BigQuery"],
            # Optional BCP-47 hints; omit for automatic language detection (93 languages)
            "language_codes": ["en-US"],
        }
    },
)
print(interaction.output_text)
```

### JavaScript/TypeScript
```typescript
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ httpOptions: { apiVersion: "v1beta" } });
const audioFile = await ai.files.upload({ file: "meeting.mp3", config: { mimeType: "audio/mp3" } });

const interaction = await ai.interactions.create({
    model: "gemini-transcribe-1",
    input: [{ type: "audio", uri: audioFile.uri, mime_type: audioFile.mimeType }],
    generation_config: {
        transcription_config: {
            mode: {
                type: "verbatim",
                timestamp_granularities: ["word"],
                diarization_mode: "speaker",
            },
            custom_vocabulary: ["Gemini", "BigQuery"],
        },
    },
});
console.log(interaction.output_text);
```

Key transcription rules and parsing gotchas:
- **Interactions `mode` schema**: Use `"smart"`, `{"type": "smart", "source_text": "..."}` (up to 64 KiB for voice editing; incompatible with word timestamps and diarization), or `{"type": "verbatim", "timestamp_granularities": ["word"], "diarization_mode": "speaker"}`. Avoid deprecated top-level `timestamp_granularities`, `diarization_mode`, and `adaptation_phrases`.
- **Capabilities & limits**: Up to 93 auto-detected / code-switched languages (`word_info.language_code` in verbatim Interactions; `audio_transcription.language_code` in `generateContent`). Up to 1,000 `custom_vocabulary` terms, now compatible with both speaker diarization (up to 8 speakers, ≤15 min, labels `spk:0`, `spk:1`, ...) and word timestamps (up to 8h).
- **Interactions `word_info` offsets**: Returned on all verbatim responses (when `timestamp_granularities` is omitted, each `word_info` spans a full segment with `speaker`/`language_code` and no `start_offset`/`end_offset`). `start_index` and `end_index` are **UTF-8 byte offsets** into `content.text` — encode to UTF-8 bytes before slicing non-ASCII transcripts.
- **`generateContent` (`GenerateContentConfig.audio_transcription_config`)**: Accepts `language_codes`, `custom_vocabulary`, `word_timestamp`, `diarization`, `mode` (`"VERBATIM"` or `"SMART"`), and `source_text`. Every `Part` sets both `part.text` and `part.audio_transcription.text`, and multi-speaker or code-switched responses span multiple parts with **no trailing whitespace** between turns (`response.text` concatenates parts directly). Join parts safely:
  - Python: `" ".join(p.audio_transcription.text for p in response.parts or [] if p.audio_transcription and p.audio_transcription.text)`
  - JS/TS: `(response.candidates?.[0]?.content?.parts ?? []).map((p) => p.audioTranscription?.text).filter(Boolean).join(" ")`
  - In `SMART` voice editing, if a command clears all text (e.g., `"Delete everything"`), `response.text` and `audio_transcription.text` may be `None`/unset — default to `""`.
- **Audio MIME types**: Supports `audio/wav`, `audio/mp3`, `audio/aiff`, `audio/aac`, `audio/ogg`, `audio/flac`, `audio/mpeg`, `audio/m4a`, `audio/opus`, `audio/webm`, and `audio/l16` (little-endian `s16le`; requires `;rate=<Hz>` on Interactions, e.g. `audio/l16;rate=16000`). Wrap G.711 A-law / μ-law in a container (e.g., WAV as `audio/wav`); raw headerless `audio/alaw` and `audio/mulaw` fail with HTTP 400.

See the [Audio Transcription guide](https://aistudio.google.com/docs/transcribe.md) ([`generateContent` guide](https://aistudio.google.com/docs/transcribe?generate-content=true)), [Gemini Transcribe 1 model page](https://aistudio.google.com/docs/models/gemini-transcribe-1.md), [Pricing](https://aistudio.google.com/docs/pricing#gemini-transcribe-1) (Free tier available; Paid tier $1.25 / 1M audio input tokens, $7.50 / 1M text output tokens, ~$0.0032/min; no Batch API, Flex, or Priority inference), and [Rate Limits](https://aistudio.google.com/docs/rate-limits#gemini-transcribe-1).

## Music Generation & Editing (Lyria 4)

Use `lyria-4` with `v1beta` (paid tier only, $0.10/song; `1,048,576` input / `65,536` output tokens) to generate 48 kHz stereo full-length songs (~45s to 5 min) with a labeled song plan and lyrics, condition or arrange purely instrumental WAV/MP3 references, and iteratively edit tracks across turns via `previous_interaction_id` (Interactions API with `store=True`) or `Part.thought_signature` (`generateContent`). Set `api_version="v1beta"` and a generous client timeout (e.g. `300_000` ms).

### Python
```python
import base64
from google import genai

client = genai.Client(http_options={"api_version": "v1beta", "timeout": 300_000})

# Turn 1: Generate a 48 kHz stereo song (MP3 default; pass response_format for uncompressed WAV)
turn1 = client.interactions.create(
    model="lyria-4",
    input=(
        "Create a 90-second nostalgic synthwave pop track at 112 BPM in A minor "
        "with analog arpeggios, punchy 80s drums, and female vocals about neon streets after rain."
    ),
    # Optional uncompressed 48 kHz stereo 16-bit PCM WAV output:
    # response_format={"type": "audio", "mime_type": "audio/wav"},
)
print(turn1.output_text)  # Labeled song plan and lyrics

# Turn 2: Multi-turn localized inpainting, outpainting, lyric edits, or single-stem edits
turn2 = client.interactions.create(
    model="lyria-4",
    previous_interaction_id=turn1.id,
    input=(
        "Between 0:40 and 0:55, replace the synth lead with a soaring electric "
        "guitar solo while keeping everything before 0:40 and after 0:55 identical."
    ),
)
if turn2.output_audio and turn2.output_audio.data:
    ext = "wav" if turn2.output_audio.mime_type == "audio/wav" else "mp3"
    with open(f"song.{ext}", "wb") as f:
        f.write(base64.b64decode(turn2.output_audio.data))
```

### JavaScript/TypeScript
```typescript
import { writeFileSync } from "node:fs";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ httpOptions: { apiVersion: "v1beta", timeout: 300_000 } });

// Turn 1: Generate a 48 kHz stereo song (MP3 default; pass response_format for uncompressed WAV)
const turn1 = await ai.interactions.create({
    model: "lyria-4",
    input:
        "Create a 90-second nostalgic synthwave pop track at 112 BPM in A minor " +
        "with analog arpeggios, punchy 80s drums, and female vocals about neon streets after rain.",
    // Optional uncompressed 48 kHz stereo 16-bit PCM WAV output:
    // response_format: { type: "audio", mime_type: "audio/wav" },
});
console.log(turn1.output_text);

// Turn 2: Multi-turn localized inpainting, outpainting, lyric edits, or single-stem edits
const turn2 = await ai.interactions.create({
    model: "lyria-4",
    previous_interaction_id: turn1.id,
    input:
        "Between 0:40 and 0:55, replace the synth lead with a soaring electric " +
        "guitar solo while keeping everything before 0:40 and after 0:55 identical.",
});
if (turn2.output_audio?.data) {
    const ext = turn2.output_audio.mime_type === "audio/wav" ? "wav" : "mp3";
    writeFileSync(`song.${ext}`, Buffer.from(turn2.output_audio.data, "base64"));
}
```

Key Lyria 4 rules and gotchas:
- **Instrumental audio references only**: Pass one WAV or MP3 file per call via Files API or inline base64 (`>= 3s`, up to ~5 min / 307s uploaded, ~30s style window). Raw uploads containing singing, speech, or humming are rejected (`PROHIBITED_CONTENT`) — to edit vocal tracks generated by `lyria-4`, chain turns with `previous_interaction_id` instead of re-uploading audio.
- **Single-stem edits & extensions**: Isolate, add, remove, or swap **one stem per call** and extend/prepend/insert sections up to ~5 min (307s total).
- **Image-to-music & 30s clips**: `lyria-4` does **not** accept image inputs (`400 INVALID_ARGUMENT`). Use `lyria-3.5` ($0.08/song, up to ~3 min) for image-to-music or `lyria-3-clip-preview` ($0.04/song) for 30-second clips.
- **Unsupported parameters & behaviors**: `system_instruction`, unsupported audio MIME types (e.g. `audio/l16`), `thinking_config` (`thinking_level`/`thinking_budget`), Google Search grounding, tools, Batch API, Flex/Priority inference, context caching, and Live API are unsupported. `stream=True` buffers until generation completes, and `usage_metadata` reports `0` output tokens (flat $0.10/song billing is unaffected). All outputs embed SynthID and C2PA provenance metadata.
- **Lyria RealTime retired**: `lyria-realtime-exp` and the Live Music API (`BidiGenerateMusic` / `live.music.connect`) shut down on December 15, 2026 with no automatic rerouting; use `lyria-4` (or `lyria-3.5` / `lyria-3-clip-preview`) for non-real-time music generation.

See the [Music Generation & Editing guide](https://aistudio.google.com/docs/music-generation.md), [Lyria 4 model page](https://aistudio.google.com/docs/models/lyria-4.md), and [Lyria Prompt Guide](https://aistudio.google.com/docs/lyria-prompt-guide.md).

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
- [Gemini Decision 2 Model](https://aistudio.google.com/docs/models/gemini-decision-2.md)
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
- [Music Generation & Editing](https://aistudio.google.com/docs/music-generation.md)
- [Lyria 4 Model](https://aistudio.google.com/docs/models/lyria-4.md)
- [Lyria Prompt Guide](https://aistudio.google.com/docs/lyria-prompt-guide.md)
- [Embeddings](https://aistudio.google.com/docs/embeddings.md)

**Multimodal Understanding:**
- [Audio](https://aistudio.google.com/docs/audio.md)
- [Audio Transcription](https://aistudio.google.com/docs/transcribe.md)
- [Gemini Transcribe 1 Model](https://aistudio.google.com/docs/models/gemini-transcribe-1.md)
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

For real-time, bidirectional audio/video/text streaming with **Gemini Live 1** (`gemini-live-1`, recommended production default), **Gemini Live Duplex 1** (`gemini-live-duplex-1`, full-duplex AV), `gemini-4-live` (Free tier / history seeding), `gemini-4-live-translate`, and `gemini-transcribe-live-1` over the **Live Interactions API** (`v1beta` WebRTC and WebSocket) or `BidiGenerateContent` (WebSocket), install the **`google-gemini/gemini-live-api-dev`** skill. It covers WebRTC media tracks and DataChannel events, interaction-scoped ephemeral auth tokens, WebSocket streaming, default voice `Fola`, voice activity detection, background reasoning, asynchronous function calling, reconnection, live translation, and live transcription.

For real-time interactive 3D/video world generation and simulation with **Genie 4** (`models/genie-4`) over Live Interactions (`interactions.connect()` via WebRTC or WebSocket), install the **`google-gemini/genie-4-live-world`** skill.
