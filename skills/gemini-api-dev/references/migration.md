# Migration Reference

How to migrate existing Gemini API code to the Interactions API and/or upgrade between model generations. Covers the agent workflow for performing migrations safely.

For detailed before/after code examples across all feature areas (text generation, multi-turn, streaming, function calling, structured output, grounding, multimodal), fetch the full migration guide: https://aistudio.google.com/docs/migrate-to-interactions.md

## Confirm the Migration Scope

**Before any edits, confirm the scope.** If the user's request does not explicitly name a single file, a specific directory, or an explicit file list, ask first and do not start editing.

Even imperative requests like "migrate my code", "upgrade to gemini 3", "migrate my app to gemini", or "switch to the Interactions API" leave the scope ambiguous. Ask:

> Before I start editing, can you confirm the scope?
> 1. Entire project
> 2. Specific subdirectory (e.g. `src/`, `api/`)
> 3. Specific file or list of files

**Sizing the scope (large repos).** Before asking, get a per-directory count:

```sh
rg -l "generate_content|generateContent|live\.music\.connect|gemini-1\.5|gemini-2\.0|gemini-2\.5|gemini-3-pro|gemini-3\.1-pro|gemini-3\.1-flash-lite|gemini-3\.1-flash-tts|gemini-3\.1-flash-image|gemini-3\.1-flash-live|gemini-3\.5|gemini-3\.6|gemini-3\.7|gemini-3\.8-flash([\"'\s]|$)|gemini-3\.8-live|gemini-3-flash|gemini-4-argon|gemini-omni-1\.1|gemini-omni-flash-preview|gemini-embedding-2-preview|text-embedding-004|veo-|imagen-|lyria-realtime-exp|lyria-3-pro-preview|lyria-3\.5|gemini-decision-1|thinking_budget|temperature" --type-not md | cut -d/ -f1 | sort | uniq -c | sort -rn
```

Present the breakdown in your question (e.g. *"Found 42 references across 3 directories: src/ (28), tests/ (10), scripts/ (4). Which to migrate?"*).

**Proceed without asking** only when the scope is already unambiguous, the user named an exact file ("migrate `app.py`"), pointed at a directory ("migrate everything under `src/`"), or already confirmed scope in an earlier turn.

## API Migration: `generateContent` → `Interactions`

The core changes when migrating from `generateContent` to the Interactions API:

| What | `generateContent` | Interactions API |
|------|----------------|-----------------|
| **SDK method** | `client.models.generate_content()` | `client.interactions.create()` |
| **Response text** | `response.text` | `interaction.steps[-1].content[0].text` |
| **Multi-turn** | Manual history array or `client.chats.create()` | `previous_interaction_id=interaction.id` |
| **Streaming** | `generate_content_stream()` / `:streamGenerateContent` | `stream=True` + `step.delta` events |
| **Structured output** | `config.response_format` inside `GenerateContentConfig` | Top-level `response_format` array |
| **Function calling** | `candidates[0].content.parts[0].function_call` | `function_call` step in `interaction.steps` |
| **Search grounding** | `groundingMetadata` on candidates | `google_search_call`/`google_search_result` steps + inline `annotations` |
| **Config/types** | `types.GenerateContentConfig(...)`, `types.Tool(...)`, `types.Content(...)`, `types.Part.*` | Not used. Interactions API uses plain Python dicts and direct params. Check the feature docs for exact format. |
| **REST endpoint** | `POST /v1beta/models/{model}:generateContent` | `POST /v1/interactions` (or `/v1beta/interactions` for beta features) |
| **SDK package** | `google-genai` >= 1.x or legacy `google-generativeai` | `google-genai` >= 3.8.0 (Python) / `@google/genai` >= 3.8.0 (JS) |

For full before/after code examples, fetch the [Migration Guide](https://aistudio.google.com/docs/migrate-to-interactions.md) or read the Interactions API documentation pages for each feature.

## Model Migration

### Deprecated Models

| Model | Status | Drop-in Replacement |
|-------|--------|-------------------|
| `gemini-4-argon` | Deprecated (auto-routes to `gemini-4-carbon` effective December 15, 2026) | `gemini-4-carbon` or `gemini-4-neon` |
| `gemini-2.5-pro` | Deprecated (auto-routes to `gemini-3.8-flash` effective December 1, 2026) | `gemini-4-neon` or `gemini-4-carbon` |
| `gemini-2.5-flash` | Deprecated (auto-routes to `gemini-3.5-flash-lite` effective December 1, 2026) | `gemini-4-hydrogen` or `gemini-3.5-flash-lite` |
| `gemini-3.7-flash` | Deprecated (auto-routes to `gemini-3.8-flash`) | `gemini-4-hydrogen` |
| `gemini-3.5-flash` | Deprecated (auto-routes to `gemini-3.6-flash`) | `gemini-4-hydrogen` |
| `gemini-3-pro-preview` | Shut down (March 9, 2026) | `gemini-4-neon` or `gemini-4-carbon` |
| `gemini-3.1-flash-tts-preview`, `gemini-2.5-flash-preview-tts`, `gemini-2.5-pro-preview-tts` | Deprecated (shutdown December 18, 2026) | `gemini-3.8-flash-tts` or `gemini-3.8-flash-lite-tts` |
| `gemini-live-2.5-flash-preview`, `gemini-2.0-flash-live-001` | Shut down | `gemini-live-1` (or `gemini-4-live` for Free tier or history seeding) |
| `gemini-2.5-flash-native-audio-preview-12-2025` | Preview (shutdown March 31, 2027) | `gemini-live-1` (or `gemini-4-live` for Free tier or history seeding) |
| `gemini-omni-1.1-flash` | Deprecated (auto-routes to `gemini-omni-1.2-flash` effective December 10, 2026) | `gemini-omni-1.2-flash` |
| `gemini-omni-flash-preview`, `veo-3.1-*`, `veo-3.0-*`, `veo-2.0-*` | Shut down / Deprecated | `gemini-omni-1.2-flash` |
| `gemini-3.1-flash-image-preview`, `gemini-2.5-flash-image-preview`, `imagen-4.0-*`, `imagen-3.0-*` | Shut down | `gemini-nano-banana-3` (paid tier) or `gemini-nano-banana-2.1` |
| `gemini-embedding-2-preview`, `text-embedding-004`, `embedding-001` | Shut down (`gemini-embedding-2-preview` auto-routes since November 6, 2026) | `gemini-embedding-2` |
| `lyria-realtime-exp` (Live Music API / `BidiGenerateMusic` / `live.music.connect`) | Shut down (December 15, 2026 — no automatic rerouting; no drop-in real-time streaming replacement) | `lyria-4` (non-real-time music generation & editing; or `lyria-3.5` / `lyria-3-clip-preview` for image-to-music or 30s clips) |
| `lyria-3-pro-preview` | Preview superseded | `lyria-4` (or `lyria-3.5` for image-to-music) |
| `gemini-2.0-flash` | Shut down | `gemini-4-hydrogen` |
| `gemini-2.0-flash-lite` | Shut down | `gemini-3.5-flash-lite` |
| `gemini-1.5-pro`, `gemini-1.5-flash` | Shut down | `gemini-4-hydrogen` |

### Active Legacy Models (migration recommended)

| Current Model | Recommended Target | Why |
|--------------|-------------------|-----|
| `gemini-3.8-flash`, `gemini-3.6-flash`, or `gemini-3-flash-preview` | `gemini-4-hydrogen` | Latest Gemini 4 daily driver: 1M unified context, `xhigh` thinking, long decode, and stronger agentic execution |
| `gemini-2.5-flash-lite` or `gemini-3.1-flash-lite` | `gemini-3.5-flash-lite` | Latest Flash-lite with Interactions API support |
| `gemini-3.1-pro-preview` | `gemini-4-neon` or `gemini-4-carbon` | Frontier-level intelligence with 1M unified context and long decode: choose `gemini-4-neon` for fast end-to-end task completion (`xhigh` thinking) or `gemini-4-carbon` for maximum reasoning depth |
| `gemini-3.1-flash-image`, `gemini-3-pro-image`, or `gemini-2.5-flash-image` (shutdown March 15, 2027) | `gemini-nano-banana-3` | Latest Nano Banana image model (paid tier only): `131k` / `65k` tokens, `1K`–`8K` output, native alpha transparency, registered layer decomposition, hard mask editing, direct upscaling, layered SVG, object segmentation, and promptable dense visual perception (`gemini-nano-banana-2.1` remains available with no shutdown date) |
| `lyria-3.5` | `lyria-4` | Flagship music model (paid tier only, `v1beta`, $0.10/song): 48 kHz stereo up to 5 min (MP3 or uncompressed WAV), instrumental audio references, multi-turn editing (`previous_interaction_id` / `Part.thought_signature`), inpainting, outpainting, and single-stem edits (`lyria-3.5` remains active for image-to-music and `lyria-3-clip-preview` for 30s clips) |
| `gemini-3.5-transcribe` or legacy audio understanding / ASR | `gemini-transcribe-1` | Drop-in speech-to-text upgrade (37% cheaper, `v1beta`): up to 8 hours per request, 93 languages, up to 1,000 `custom_vocabulary` terms (compatible with diarization and word timestamps), smart voice editing, and speaker diarization (`spk:0`/`spk:1`, up to 8 speakers, ≤15 min). `gemini-3.5-transcribe` remains available as previous generation |
| `gemini-decision-1` | `gemini-decision-2` | Higher accuracy and lower latency at the same price ($0.10/1M input tokens, 0 output tokens, `v1beta`), full `[0, 1]` `noul` range, and spread-aware `score` `confidence`. Requires removing `[0.01, 0.99]` assertions and recalibrating thresholds (`gemini-decision-1` remains active with no shutdown date) |
| Legacy Live API (`gemini-3.8-live`, `gemini-3.8-live-extended-thinking`, `gemini-3.5-live-translate-preview`, `gemini-3.5-transcribe-live`, `gemini-3.1-flash-live-preview`, `gemini-2.5-flash-native-audio-*`, `gemini-2.0-flash-live-001`) | `gemini-live-1`, `gemini-live-duplex-1`, `gemini-4-live` (Free tier / history seeding only), `gemini-4-live-translate`, or `gemini-transcribe-live-1` | Install `google-gemini/gemini-live-api-dev` skill and see its `references/migration.md` for Live Interactions API (`v1beta` WebRTC & WebSocket, `google-genai >= 3.7.0` / `@google/genai >= 3.7.0`, default voice `Fola`), `BidiGenerateContent` protocol deltas, and Live Transcribe 1 updates |

### Managed Agents

| Agent | Status | Drop-in Replacement | Notes |
|-------|--------|---------------------|-------|
| `antigravity-preview-05-2026` | Deprecated (October 5, 2026) | `antigravity-preview-09-2026` | Requests redirect to `antigravity-preview-09-2026` after October 5, 2026. |
| `deep-research-pro-preview-12-2025` | Deprecated (shutdown October 23, 2026) | `deep-research-preview-04-2026` or `deep-research-max-preview-04-2026` | Update `agent` parameter in `interactions.create`. |

> **Note:** Within the Interactions API, model upgrades are generally drop-in — change the model string and verify. The breaking changes are at the **API level** (generateContent → Interactions) and parameter deprecations (`temperature`, `top_p`, `top_k`).

## Migration Checklist

Every item is tagged: **`[BLOCKS]`** items cause errors or broken behavior if missed. **`[TUNE]`** items are quality/performance adjustments.

### API Migration (generateContent → Interactions)

- [ ] Updated SDK: `google-genai` >= 3.8.0 (Python) / `@google/genai` >= 3.8.0 (JS)
- [ ] Checked `v1` vs `v1beta` routing (`[BLOCKS]` on SDK >= 3.0.0): SDKs >= 3.0.0 default to the stable `v1` API for the Interactions API. Opt in to `v1beta` (`http_options={"api_version": "v1beta"}` in Python, `{ httpOptions: { apiVersion: "v1beta" } }` or `{ apiVersion: "v1beta" }` in JS/TS, per-call `api_version="v1beta"`, or `GOOGLE_GENAI_API_VERSION=beta`) when calling `v1beta`-only surfaces such as Managed Agents (`agent=...` / `client.agents`), the [Decisions API](https://aistudio.google.com/docs/decisions-api.md) (`client.decisions.create` / `ai.decisions.create`, >= 3.2.0), Audio Transcription (`gemini-transcribe-1`), Music Generation (`lyria-4`, `lyria-3.5`, `lyria-3-clip-preview`), Live API / Live Interactions (`gemini-live-1`, `gemini-live-duplex-1`, `BidiGenerateContent`, `interactions.connect()`, Ephemeral Tokens, Voices API), or Nano Banana 3 `v1beta` image fields (`response_format.background`, `mime_type="image/png"`, `image_size="8K"`, `generation_config.image_config.task`, and `ImageContent.annotations` `image_metadata`, >= 3.8.0)
- [ ] Replaced `client.models.generate_content()` → `client.interactions.create()`
- [ ] Replaced `response.text` → `interaction.output_text`
- [ ] Replaced `response.candidates[0].content.parts` → iterate `interaction.steps`
- [ ] Replaced `client.chats.create()` / manual history → `previous_interaction_id`
- [ ] Removed all `types.*` wrappers (`GenerateContentConfig`, `Tool`, `Content`, `Part`) — Interactions API uses plain dicts. Check feature docs for exact format.
- [ ] Moved `response_format` from `GenerateContentConfig` to top-level parameter
- [ ] Replaced `generate_content_stream()` → `stream=True` + step-based event handling
- [ ] Updated function calling: candidates-based → step-based tool lifecycle
- [ ] REST: Changed endpoint to `/v1/interactions` (or `/v1beta/interactions` for beta features)
- [ ] REST: Add `Api-Revision: 2026-05-20` header (SDK >= 2.0.0 sets it automatically)
- [ ] Replaced `google-generativeai` (Python) → `google-genai` >= 3.8.0
- [ ] Replaced `@google/generative-ai` (JS) → `@google/genai` >= 3.8.0
- [ ] Updated all import statements to match new package names

### Model String Updates

- [ ] Replaced `gemini-2.0-*` and `gemini-1.5-*` model strings with current equivalents
- [ ] Replaced deprecated `gemini-4-argon` (auto-routes to `gemini-4-carbon` effective December 15, 2026) → `gemini-4-carbon` (maximum reasoning depth) or `gemini-4-neon` (faster responses)
- [ ] Replaced deprecated `gemini-2.5-pro` (auto-routes to `gemini-3.8-flash` since December 1, 2026) → `gemini-4-neon` or `gemini-4-carbon`
- [ ] Replaced deprecated `gemini-2.5-flash` (auto-routes to `gemini-3.5-flash-lite` since December 1, 2026) → `gemini-4-hydrogen` or `gemini-3.5-flash-lite`
- [ ] Replaced deprecated `gemini-3.7-flash` and `gemini-3.5-flash` → `gemini-4-hydrogen`
- [ ] Consider upgrading `gemini-3.8-flash`, `gemini-3.6-flash`, and `gemini-3-flash-preview` → `gemini-4-hydrogen`
- [ ] Consider upgrading `gemini-3.1-flash-lite` and `gemini-2.5-flash-lite` → `gemini-3.5-flash-lite`
- [ ] Replaced shut-down `gemini-3-pro-preview` (and consider upgrading `gemini-3.1-pro-preview`) → `gemini-4-neon` or `gemini-4-carbon`
- [ ] Replaced deprecated `gemini-3.1-flash-tts-preview` and `gemini-2.5-*-tts` (shutdown December 18, 2026) → `gemini-3.8-flash-tts` or `gemini-3.8-flash-lite-tts`
- [ ] Consider upgrading `gemini-3.1-flash-image` / `gemini-3-pro-image` (or `gemini-nano-banana-2.1` for 8K, transparency, layers, masks, upscaling, SVG, or dense perception) and replaced shut-down `gemini-3.1-flash-image-preview` / `imagen-*` → `gemini-nano-banana-3` (paid tier only)
- [ ] Replaced deprecated `gemini-omni-1.1-flash` (auto-routes to `gemini-omni-1.2-flash` since December 10, 2026), `gemini-omni-flash-preview`, and `veo-*` → `gemini-omni-1.2-flash`
- [ ] Replaced `gemini-embedding-2-preview` and `text-embedding-004` → `gemini-embedding-2`
- [ ] Removed retired `lyria-realtime-exp` / Live Music API (`BidiGenerateMusic` / `live.music.connect`, shut down December 15, 2026 with no rerouting), replaced `lyria-3-pro-preview`, and consider upgrading `lyria-3.5` (except image-to-music) → `lyria-4` (paid tier only)
- [ ] Consider upgrading `gemini-3.5-transcribe` → `gemini-transcribe-1` (drop-in, 37% cheaper, up to 8h per request)
- [ ] Consider upgrading `gemini-decision-1` → `gemini-decision-2` (requires removing `[0.01, 0.99]` `noul` assertions, auditing `score` `confidence`, and recalibrating thresholds; see *Migrate to Gemini Decision 2* below)
- [ ] Replaced legacy Live API models (`gemini-3.8-live`, `gemini-3.8-live-extended-thinking`, `gemini-3.1-flash-live-preview`, `gemini-2.5-flash-native-audio-*`, `gemini-2.0-flash-live-001`) → `gemini-live-1` (production default on Live Interactions `v1beta` WebRTC/WS or `BidiGenerateContent`; keep `gemini-4-live` only for Free tier or history seeding; see `google-gemini/gemini-live-api-dev` `references/migration.md`)

### Agent Updates

- [ ] Upgrade `antigravity-preview-05-2026` → `antigravity-preview-09-2026` (deprecated October 5, 2026; redirected afterwards)
- [ ] Upgrade `deep-research-pro-preview-12-2025` → `deep-research-preview-04-2026` or `deep-research-max-preview-04-2026` (deprecated, shutdown October 23, 2026)

### Migrate to Gemini 4 Hydrogen

Use this checklist when migrating from `gemini-3.8-flash` (or earlier) to `gemini-4-hydrogen`. Adding or switching between `gemini-4-hydrogen`, `gemini-4-neon`, and `gemini-4-carbon` across turns requires no request schema changes (Hydrogen and Neon default to `thinking_level="high"` and add `"xhigh"`, while Carbon defaults to `"medium"` and caps at `"high"`). For full details on supported APIs, context window sizes, parameter changes, and continuation patterns, fetch [What's new in Gemini 4 Hydrogen](https://aistudio.google.com/docs/whats-new-gemini-4-hydrogen.md) and the [Long Decode guide](https://aistudio.google.com/docs/long-decode.md).

- [ ] **Check for unsupported APIs before migrating**: Look up unsupported APIs and features in [What's new in Gemini 4 Hydrogen](https://aistudio.google.com/docs/whats-new-gemini-4-hydrogen.md) (e.g., explicit context caching `cachedContents` / `caches.create`), ensure they are not used, and flag any unsupported usage to the user before migrating
- [ ] Updated SDK: `google-genai` >= 3.2.0 (Python) / `@google/genai` >= 3.2.0 (JS)
- [ ] Updated model name to `gemini-4-hydrogen`
- [ ] Removed `temperature`, `top_p`, `top_k` from config
- [ ] Replaced `thinking_budget` with `thinking_level` (`low`, `medium`, `high` default, `xhigh`) and removed `"minimal"` (rejected with an error on `gemini-4-hydrogen`)
- [ ] Reviewed `max_output_tokens`: raise any limit below `32,768` to at least `32,768` (input, thinking, and output share one 1M token window; default cap is `65,536` tokens without long decode)
- [ ] **Decide whether long decode is needed**: Refer to the [Long Decode guide](https://aistudio.google.com/docs/long-decode.md) (input, thinking, and output share a single 1M token window). Only if needed for the workload:
  - [ ] Set `max_output_tokens` explicitly above `65,536` (up to `1,048,576` minus input tokens)
  - [ ] Enable [long decode](https://aistudio.google.com/docs/long-decode.md) via [background execution](https://aistudio.google.com/docs/background-execution.md) (`background=True`), poll while `interaction.status in ("in_progress", "queued")`, and join text across all `model_output` steps in `interaction.steps`
  - [ ] Do not use `total_input_tokens` for context compaction, as it sums input tokens across all continuation hops
  - [ ] Increase HTTP client read timeouts to at least 15–20 minutes

### Migrate to Gemini 4 Neon

Use this checklist when migrating to `gemini-4-neon`. Switching between Gemini 4 models (`gemini-4-hydrogen`, `gemini-4-neon`, `gemini-4-carbon`, or upgrading from deprecated `gemini-4-argon`) requires no request schema changes — swap the model ID, note that `gemini-4-neon` is paid tier only, and check `thinking_level` defaults (Neon and Hydrogen default to `"high"` and support `"xhigh"`, while Carbon defaults to `"medium"` and caps at `"high"`). For full details on supported APIs, context window sizes, parameter changes, and continuation patterns, fetch [What's new in Gemini 4 Neon](https://aistudio.google.com/docs/whats-new-gemini-4-neon.md) and the [Long Decode guide](https://aistudio.google.com/docs/long-decode.md).

- [ ] **Check for unsupported APIs before migrating**: Look up unsupported APIs and features in [What's new in Gemini 4 Neon](https://aistudio.google.com/docs/whats-new-gemini-4-neon.md) (e.g., explicit context caching `cachedContents` / `caches.create`), ensure they are not used, and flag any unsupported usage to the user before migrating
- [ ] Updated SDK: `google-genai` >= 3.2.0 (Python) / `@google/genai` >= 3.2.0 (JS)
- [ ] Updated model name to `gemini-4-neon` (paid tier only)
- [ ] Removed `temperature`, `top_p`, `top_k` from config
- [ ] Replaced `thinking_budget` with `thinking_level` (`low`, `medium`, `high` default, `xhigh`) and removed `"minimal"` (rejected with an error on `gemini-4-neon`)
- [ ] Reviewed `max_output_tokens`: raise any limit below `32,768` to at least `32,768` (input, thinking, and output share one 1M token window; default cap is `65,536` tokens without long decode)
- [ ] **Decide whether long decode is needed**: Refer to the [Long Decode guide](https://aistudio.google.com/docs/long-decode.md) (input, thinking, and output share a single 1M token window). Only if needed for the workload:
  - [ ] Set `max_output_tokens` explicitly above `65,536` (up to `1,048,576` minus input tokens)
  - [ ] Enable [long decode](https://aistudio.google.com/docs/long-decode.md) via [background execution](https://aistudio.google.com/docs/background-execution.md) (`background=True`), poll while `interaction.status in ("in_progress", "queued")`, and join text across all `model_output` steps in `interaction.steps`
  - [ ] Do not use `total_input_tokens` for context compaction, as it sums input tokens across all continuation hops
  - [ ] Increase HTTP client read timeouts to at least 15–20 minutes

### Migrate to Gemini 4 Carbon

Use this checklist when migrating to `gemini-4-carbon` (including upgrading from deprecated `gemini-4-argon`, which automatically routes to `gemini-4-carbon` effective December 15, 2026). Upgrading from `gemini-4-argon` to `gemini-4-carbon` requires no request schema changes — swap the model ID and ensure `max_output_tokens` and HTTP timeouts accommodate longer thinking passes. For full details on supported APIs, context window sizes, parameter changes, and continuation patterns, fetch [What's new in Gemini 4 Carbon](https://aistudio.google.com/docs/whats-new-gemini-4-carbon.md) and the [Long Decode guide](https://aistudio.google.com/docs/long-decode.md).

- [ ] **Check for unsupported APIs before migrating**: Look up unsupported APIs and features in [What's new in Gemini 4 Carbon](https://aistudio.google.com/docs/whats-new-gemini-4-carbon.md) (e.g., explicit context caching), ensure they are not used, and flag any unsupported usage to the user before migrating
- [ ] Updated SDK: `google-genai` >= 3.2.0 (Python) / `@google/genai` >= 3.2.0 (JS)
- [ ] Updated model name to `gemini-4-carbon`
- [ ] Removed `temperature`, `top_p`, `top_k` from config
- [ ] Replaced `thinking_budget` with `thinking_level` (`low`, `medium`, `high`)
- [ ] Reviewed `max_output_tokens`: raise any limit below `32,768` to at least `32,768` (default cap is `65,536` tokens without long decode)
- [ ] **Decide whether long decode is needed**: Refer to the [Long Decode guide](https://aistudio.google.com/docs/long-decode.md) (input, thinking, and output share a single 1M token window). Only if needed for the workload:
  - [ ] Set `max_output_tokens` explicitly above `65,536` (up to `1,048,576` minus input tokens)
  - [ ] Enable [long decode](https://aistudio.google.com/docs/long-decode.md) via [background execution](https://aistudio.google.com/docs/background-execution.md) (`background=True`), poll while `interaction.status in ("in_progress", "queued")`, and join text across all `model_output` steps in `interaction.steps`
  - [ ] Do not use `total_input_tokens` for context compaction, as it sums input tokens across all continuation hops
  - [ ] Increase HTTP client read timeouts to at least 15–20 minutes

### Migrate to Gemini 3.5 Flash-Lite

Use this checklist if the user requests to migrate to Gemini 3.5 Flash-Lite. For full documentation of the changes, fetch the [What's new in Gemini 3.6 and 3.5 Flash-Lite guide](https://aistudio.google.com/docs/whats-new-gemini-3.6.md) and look for the migration section.

- [ ] Updated model name to `gemini-3.5-flash-lite`
- [ ] Removed `temperature`, `top_p`, `top_k` from config
- [ ] Replaced `thinking_budget` with `thinking_level` (`minimal`, `low`, `medium`, `high`)

### Migrate to Gemini 3.8 TTS (`gemini-3.8-flash-tts` or `gemini-3.8-flash-lite-tts`)

For full migration details, output formats, and prompting guide, fetch the [Speech Generation guide](https://aistudio.google.com/docs/speech-generation.md) (see `#migration` and `#prompting-guide`), [Voice Design](https://aistudio.google.com/docs/voice-design.md), and [Voice Replication](https://aistudio.google.com/docs/voice-replication.md).

- [ ] Updated model to `gemini-3.8-flash-tts` (creative fidelity) or `gemini-3.8-flash-lite-tts` (fast/cost-efficient replacement for `gemini-3.1-flash-tts-preview`)
- [ ] Moved turn-level directions (`style`) and speaker labels (`speaker`) out of transcript `text` into `annotations: [{"type": "speech_metadata", "speaker": "...", "style": "..."}]` (`text` is treated strictly as a verbatim transcript)
- [ ] Specified `speaker` inside `speech_metadata` on **every** turn in multi-speaker requests
- [ ] Accounted for default WAV (`audio/wav` with RIFF header) output on unary requests: remove manual WAV header wrappers (`wave` / `ffmpeg`), or explicitly set `response_format={"type": "audio", "mime_type": "audio/l16"}` (or `"audio/mulaw"` / `"audio/alaw"`). Streaming (`stream=True`) still defaults to headerless `audio/l16`.
- [ ] Kept inline tags (`<laugh>`, `<sigh>`, `<cough>`, `<breath>`, `<short pause>`) and pipe backchannels (`|mhm|`) only for point-in-time vocal events; avoid sound-effect tags
- [ ] Replaced multi-paragraph `"Audio Profile"` / `"Director's Notes"` blocks with a custom voice created via [Voice Design](https://aistudio.google.com/docs/voice-design.md) (`client.voices.create()` → `voice_...`)

### Migrate to Nano Banana 3 (`gemini-nano-banana-3`)

For full image generation, editing, transparency, layer decomposition, hard-mask, upscaling, layered SVG, and dense perception details, fetch the [Image Generation guide](https://aistudio.google.com/docs/image-generation.md), [Nano Banana 3 model page](https://aistudio.google.com/docs/models/gemini-nano-banana-3.md), [Image Understanding guide](https://aistudio.google.com/docs/image-understanding.md), and [Visual Perception with Nano Banana 3](https://aistudio.google.com/learn/visual-perception-with-nano-banana-3).

- [ ] Updated SDK: `google-genai` >= 3.8.0 (Python) / `@google/genai` >= 3.8.0 (JS/TS)
- [ ] Updated model name to `gemini-nano-banana-3` (**paid tier only** — no Free tier; `gemini-nano-banana-2.1` remains available with no shutdown date)
- [ ] Opted in to `v1beta` (`[BLOCKS]` on SDK >= 3.0.0 when using new NB3 fields): core `1K`/`2K`/`4K` generation and editing work on default `v1`, while `response_format.background`, `response_format.mime_type="image/png"`, `response_format.image_size="8K"`, `generation_config.image_config.task` (`"upscale"` / `"svg_layering"`), and `ImageContent.annotations` (`{"type": "image_metadata", "reference_type": "base_image" | "mask"}`) require `v1beta` (`http_options={"api_version": "v1beta"}` in Python, `{ httpOptions: { apiVersion: "v1beta" } }` or `{ apiVersion: "v1beta" }` in JS/TS, or per-call `api_version="v1beta"`)
- [ ] Verified `thinking_level` (`[BLOCKS]`): supports `"minimal"`, `"medium"` (default), and `"high"`; `"low"` is disabled and returns `400 INVALID_ARGUMENT` (`task="svg_layering"` uses `"medium"` or `"high"`)
- [ ] Removed `max_output_tokens` (`[BLOCKS]`): unsupported on Nano Banana models — omit it from image generation requests
- [ ] Verified resolution and upscaling rules (`[BLOCKS]`): supports `"1K"` (default), `"2K"`, `"4K"`, and `"8K"` (no `"512"`); direct upscaling (`image_config={"task": "upscale"}`) accepts 1–14 image-only inputs (no text prompt, omit `aspect_ratio`, no tools) and requires `>= 2K` input for `"8K"` target
- [ ] Verified transparency, layer decomposition, hard mask, and layered SVG rules:
  - [ ] `background="transparent"` requires `mime_type="image/png"` or unset (`"image/jpeg"` returns `400 INVALID_ARGUMENT`); threshold empty pixels at `alpha < 16`
  - [ ] Layer decomposition (3–6 full-canvas PNG layers): leave `background` unset or `"auto"` (not `"transparent"`), set `mime_type="image/png"`, match source `aspect_ratio`, and use `thinking_level="high"`
  - [ ] Hard mask editing (`annotations=[{"type": "image_metadata", "reference_type": "base_image" | "mask"}]`): mask must be lossless `image/png` matching EXIF-oriented `base_image` dimensions (white `> 127` edits, black stays untouched)
  - [ ] Layered SVG (`image_config={"task": "svg_layering"}`): single-turn only (no `previous_interaction_id`, no tools), returning both `image/svg+xml` and a flattened PNG preview in `interaction.steps`
  - [ ] Promptable dense visual perception: request `mime_type="image/png"` (on `v1beta`) to avoid JPEG artifacts
- [ ] Raised HTTP client timeout to at least `300_000` ms (`300s`) for `4K`/`8K`, layered SVG, and multi-layer decomposition (`[TUNE]`)

### Migrate to Nano Banana 2.1 (`gemini-nano-banana-2.1`)

For full image generation details, resolutions, aspect ratios, and multi-image referencing, fetch the [Image Generation guide](https://aistudio.google.com/docs/image-generation.md) and [Nano Banana 2.1 model page](https://aistudio.google.com/docs/models/gemini-nano-banana-2.1.md).

- [ ] Updated model name to `gemini-nano-banana-2.1`
- [ ] Take advantage of expanded 131,072 input token limit (65k on previous generation) and 32,768 output token limit
- [ ] Multi-image reference support: up to 14 reference images (character consistency for up to 4 characters, object fidelity for up to 10 objects)
- [ ] Support for wide / panoramic aspect ratios (`1:4`, `4:1`, `1:8`, `8:1`) and output resolutions (`1K` default, `2K`, `4K`)
- [ ] Grounding with Google Web and Image Search supported natively
- [ ] Configurable thinking levels (`minimal`, `medium` default, `high`)

### Migrate to Gemini Omni 1.2 Flash (`gemini-omni-1.2-flash`)

For full video generation, editing, extension, and reference parameters, fetch the [Video Generation & Editing guide](https://aistudio.google.com/docs/omni.md).

- [ ] Updated model name from `gemini-omni-1.1-flash` (or `gemini-omni-flash-preview`) to `gemini-omni-1.2-flash`
- [ ] Reviewed `response_format.duration`: supports `"3s"` to `"15s"` in 1-second increments (`"10s"` default) for text-to-video, single-frame image-to-video, reference-to-video, and video editing; two-frame keyframe interpolation (start + end frame) and per-turn video extensions support `"3s"` to `"10s"` (up to `30s` cumulative length)
- [ ] Removed deprecated `<FIRST_FRAME>`, `<LAST_FRAME>`, `<IMAGE_REF_*>`, `<VIDEO_REF_*>`, and `[# Sources ...]` prompt tags in favor of natural-language descriptions of uploaded media
- [ ] Kept `generation_config.video_config.task` unset by default (use only as a fallback if natural-language prompting is ambiguous, as `task` adds strict media-count constraints)
- [ ] Verified reference media rules: **reference images** (up to 6, including on `"15s"` clips) work across new video generation (R2V), video editing, and prompt-based video extension; **only reference videos** are restricted to new video generation (not video editing or extension) and capped at **1 reference video** on `"11s"`–`"15s"` clips (up to 3 reference videos on `"3s"`–`"10s"` clips)

### Migrate to Gemini Transcribe 1 (`gemini-transcribe-1`)

For full audio transcription parameters, voice editing, and `generateContent` examples, fetch the [Audio Transcription guide](https://aistudio.google.com/docs/transcribe.md) ([`generateContent` guide](https://aistudio.google.com/docs/transcribe?generate-content=true)), [Gemini Transcribe 1 model page](https://aistudio.google.com/docs/models/gemini-transcribe-1.md), [Pricing](https://aistudio.google.com/docs/pricing#gemini-transcribe-1), and [Rate Limits](https://aistudio.google.com/docs/rate-limits#gemini-transcribe-1).

- [ ] Updated model name from `gemini-3.5-transcribe` to `gemini-transcribe-1` (`gemini-3.5-transcribe` remains available as previous generation; `gemini-transcribe-1` is a drop-in upgrade and 37% cheaper — Free tier available; Paid tier $1.25 / 1M audio input tokens, $7.50 / 1M text output tokens, ~$0.0032/min / $0.19/hr; no Batch API, Flex, or Priority inference)
- [ ] Configured `v1beta` routing (`[BLOCKS]`): Initialize the client with `http_options={"api_version": "v1beta"}` (Python) or `{ httpOptions: { apiVersion: "v1beta" } }` (JS/TS)
- [ ] Removed unnecessary client-side chunking for plain transcription and word-level timestamps on recordings ≤8 hours (`1,048,576` input / `262,144` output tokens); only split audio into ≤15-minute segments when speaker diarization is enabled
- [ ] Used `background=True` in `client.interactions.create(...)` and polled `client.interactions.get(interaction.id)` until `status == "completed"` for multi-hour recordings (1–8 hours) on the Interactions API to avoid synchronous HTTP timeouts (`[BLOCKS]`)
- [ ] Migrated Interactions `transcription_config` to the `mode` schema (`"smart"`, `{"type": "smart", "source_text": "..."}` up to 64 KiB, or `{"type": "verbatim", "timestamp_granularities": ["word"], "diarization_mode": "speaker"}`) and replaced deprecated top-level `timestamp_granularities`, `diarization_mode`, and `adaptation_phrases` with `custom_vocabulary` (up to 1,000 terms)
- [ ] Removed any validation forbidding `custom_vocabulary` alongside speaker diarization or word timestamps — they are now compatible (`smart` mode remains incompatible with word timestamps and diarization)
- [ ] Updated speaker label parsing for `spk:0`, `spk:1`, ... (not `spk_1`/`spk_2`; up to 8 speakers, ≤15 min, verbatim mode only) and language detection (`word_info.language_code` in Interactions; `audio_transcription.language_code` in `generateContent`, up to 93 languages)
- [ ] Handled Interactions `word_info` offsets as UTF-8 byte offsets into `content.text` (encode to UTF-8 bytes before slicing non-ASCII transcripts; when `timestamp_granularities` is omitted, each `word_info` spans a full segment with no `start_offset`/`end_offset`) (`[BLOCKS]`)
- [ ] Updated `generateContent` (`GenerateContentConfig.audio_transcription_config`) response parsing to join text across all parts with spaces (`" ".join(p.audio_transcription.text for p in response.parts or [] if p.audio_transcription and p.audio_transcription.text)` in Python; `(response.candidates?.[0]?.content?.parts ?? []).map((p) => p.audioTranscription?.text).filter(Boolean).join(" ")` in JS/TS), since multi-speaker and code-switched responses span multiple parts without trailing whitespace, and default to `""` when `SMART` voice editing clears all text (`None`/unset) (`[BLOCKS]`)
- [ ] Verified audio MIME types (`[BLOCKS]`): Supported formats are `audio/wav`, `audio/mp3`, `audio/aiff`, `audio/aac`, `audio/ogg`, `audio/flac`, `audio/mpeg`, `audio/m4a`, `audio/opus`, `audio/webm`, `audio/l16` (little-endian `s16le`; requires `;rate=<Hz>` on Interactions). Wrap G.711 A-law / μ-law in a container (e.g., WAV as `audio/wav`); raw headerless `audio/alaw` and `audio/mulaw` fail with HTTP 400

### Migrate to Lyria 4 (`lyria-4`)

For full music generation, instrumental audio references, multi-turn editing, localized inpainting, outpainting, single-stem edits, and `generateContent` examples, fetch the [Music Generation & Editing guide](https://aistudio.google.com/docs/music-generation.md), [Lyria 4 model page](https://aistudio.google.com/docs/models/lyria-4.md), and [Lyria Prompt Guide](https://aistudio.google.com/docs/lyria-prompt-guide.md).

- [ ] Updated model name to `lyria-4` (**paid tier only**, $0.10/song — no Free tier; `1,048,576` input / `65,536` output tokens, ~45s to 5 min 48 kHz stereo). Keep `lyria-3.5` ($0.08/song, up to ~3 min) for **image-to-music** workflows and `lyria-3-clip-preview` ($0.04/song) for **30-second clips**
- [ ] Configured `v1beta` routing (`[BLOCKS]`): `models/lyria-4` (like all Lyria models) is exposed on `v1beta` only and returns HTTP 404 on SDK >= 3.0.0's default `v1` endpoint — initialize the client with `http_options={"api_version": "v1beta", "timeout": 300_000}` (Python) or `{ httpOptions: { apiVersion: "v1beta", timeout: 300_000 } }` (JS/TS)
- [ ] Removed retired `lyria-realtime-exp` and Live Music API (`BidiGenerateMusic` / `live.music.connect`) calls (`[BLOCKS]`): shut down December 15, 2026 with hard WebSocket close / HTTP `4xx` errors and no automatic rerouting; there is no drop-in real-time streaming replacement
- [ ] Checked image-input routing (`[BLOCKS]`): `lyria-4` rejects image inputs with `400 INVALID_ARGUMENT` — route image-conditioned music prompts to `lyria-3.5` or `lyria-3-clip-preview`
- [ ] Configured output format as needed: `lyria-4` returns 48 kHz stereo 192 kbps MP3 (`audio/mpeg`) by default; request uncompressed 48 kHz stereo 16-bit PCM WAV via `response_format={"type": "audio", "mime_type": "audio/wav"}` (Interactions API) or `generationConfig.responseFormat.audio.mimeType="AUDIO_WAV"` (`generateContent`)
- [ ] Validated audio references (`[BLOCKS]`): `lyria-4` accepts one **purely instrumental** WAV or MP3 clip per call (`>= 3s`, up to ~5 min / 307s uploaded, ~30s style window). Raw audio containing vocals, speech, or humming fails with `PROHIBITED_CONTENT` — chain vocal track edits via `previous_interaction_id` instead of re-uploading audio
- [ ] Adopted multi-turn song and stem editing: keep `store=True` (default) on the Interactions API and pass `previous_interaction_id` across turns (or pass back the audio `Part` with its `thought_signature` on `generateContent`) for localized inpainting, left/right outpainting, lyric edits, and **single-stem edits** (one stem per call, up to ~5 min / 307s total)
- [ ] Removed unsupported parameters (`[BLOCKS]`): omit `system_instruction`, `thinking_config` (`thinking_level` / `thinking_budget`), unsupported audio MIME types (such as `audio/l16`), Google Search grounding, tools, Batch API, Flex/Priority inference, context caching, and Live API calls
- [ ] Raised HTTP client timeout to at least `300_000` ms (`300s`) (`[TUNE]`), and accounted for buffered streaming (`stream=True` returns once generation completes) and `usage_metadata` reporting `0` output tokens (flat per-song billing is unaffected; SynthID and C2PA metadata are embedded automatically)

### Migrate to Gemini Decision 2 (`gemini-decision-2`)

For full calibration details, request schemas, and examples, fetch the [Decisions API guide](https://aistudio.google.com/docs/decisions-api.md) (see `#calibration-migration`), [Gemini Decision 2 model page](https://aistudio.google.com/docs/models/gemini-decision-2.md), [Pricing](https://aistudio.google.com/docs/pricing#gemini-decision-2), and [Rate limits](https://aistudio.google.com/docs/rate-limits#gemini-decision-2).

- [ ] Updated model name from `gemini-decision-1` to bare `gemini-decision-2` (no `models/` prefix; `gemini-decision-1` remains active with no shutdown date; Free tier available, Paid tier $0.10 / 1M input tokens, 0 output tokens, 262,144 input token limit, up to 1,000 questions per request; no Batch API, caching, Flex, or Priority inference)
- [ ] Configured `v1beta` routing (`[BLOCKS]`): Initialize the client with `http_options={"api_version": "v1beta"}` (Python) or `{ apiVersion: "v1beta" }` / `{ httpOptions: { apiVersion: "v1beta" } }` (JS/TS)
- [ ] Removed `[0.01, 0.99]` client assertions on `noul` (`[BLOCKS]`): `gemini-decision-2` returns yes/no probabilities across the full `[0, 1]` range (including values below `0.01` and above `0.99`, with `confidence` up to `1.0`)
- [ ] Audited `score` `confidence` consumers (`[BLOCKS]` if code assumes `max(probabilities)`): `gemini-decision-2` returns spread-aware confidence from `0` to `1` reflecting how tightly predictions cluster around `score`. To read the highest single level probability, compute `max(score_answer.probabilities.values())` (Python) or `Math.max(...Object.values(scoreAnswer.probabilities))` (JS/TS)
- [ ] Recalibrated thresholds per question type on labeled examples from your traffic (`[TUNE]`), weighing false positives against false negatives
- [ ] Verified media `resolution` settings (`[BLOCKS]`): `"ultra_high"` applies to `image` blocks only; `"low"`, `"medium"`, and `"high"` apply to `video` and PDF `document` blocks (`"ultra_high"` returns HTTP `400`); omit `resolution` on `audio` blocks

---

## Verify the Migration

After updating, run a spot-check to confirm the Interactions API is working:

1. Make a single `client.interactions.create()` call with a simple input
2. Assert `interaction.steps` is not empty
3. Assert at least one step has `type == "model_output"` with non-empty text
4. For multi-turn, verify `previous_interaction_id` preserves context across turns

For verification code snippets, fetch the [Migration Guide](https://aistudio.google.com/docs/migrate-to-interactions.md).
