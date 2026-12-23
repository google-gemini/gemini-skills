# Gemini Live API Migration & Upgrading Reference

Step-by-step checklists and protocol deltas for migrating legacy Live API models (`2.0`, `2.5`, `3.1`, `3.5`, `3.8`) and `BidiGenerateContent` / `gemini-4-live` integrations to **Gemini Live 1** (`gemini-live-1`), **Gemini Live Duplex 1** (`gemini-live-duplex-1`), and the **Live Interactions API** (`v1beta`, WebRTC and WebSocket), alongside `gemini-4-live` (Free tier / history seeding), `gemini-4-live-translate`, and `gemini-transcribe-live-1`.

Canonical docs:
- [Live API Overview](https://aistudio.google.com/docs/live-api.md) · [Live Interactions API](https://aistudio.google.com/docs/live-api/live-interactions.md) · [Gemini Live Duplex Guide](https://aistudio.google.com/docs/live-api/duplex.md)
- [Gemini Live 1 Model Card](https://aistudio.google.com/docs/models/gemini-live-1.md) · [Gemini Live Duplex 1 Model Card](https://aistudio.google.com/docs/models/gemini-live-duplex-1.md)
- [Gemini 4 Live Model Card](https://aistudio.google.com/docs/models/gemini-4-live.md) · [Gemini 4 Live Translate Model Card](https://aistudio.google.com/docs/models/gemini-4-live-translate.md) · [Gemini Transcribe Live 1 Model Card](https://aistudio.google.com/docs/models/gemini-transcribe-live-1.md)

---

## 1. Model Replacements & Routing

| Legacy / Existing Model | Recommended Target | Notes |
| :--- | :--- | :--- |
| `gemini-3.8-live` | **`gemini-live-1`** | Production default (Live Interactions WebRTC/WS or `BidiGenerateContent` WS; Paid tier). Use `gemini-4-live` only if Free tier or history seeding is required. |
| `gemini-3.8-live-extended-thinking` | **`gemini-live-1`** | Set `thinking_level` to `"low"`/`"medium"`/`"high"` on Live Interactions or `"LOW"`/`"MEDIUM"`/`"HIGH"` on `BidiGenerateContent`. Use `gemini-4-live` only if Free tier or history seeding is required. |
| `gemini-3.1-flash-live-preview` | **`gemini-live-1`** | Production default (or `gemini-4-live` only for Free tier or history seeding). |
| `gemini-2.5-flash-native-audio-preview-12-2025` | **`gemini-live-1`** | Preview shutting down March 31, 2027 (or `gemini-4-live` only for Free tier or history seeding). |
| `gemini-live-2.5-flash-preview`, `gemini-2.0-flash-live-001` | **`gemini-live-1`** | Shut down (or `gemini-4-live` only for Free tier or history seeding). |
| `gemini-4-live` *(Stable — no shutdown date)* | **`gemini-live-1`** *(or stay on `gemini-4-live`)* | Upgrade for Live Interactions WebRTC/WS and 95% implicit caching discount. **Stay on `gemini-4-live`** for Free tier access, conversation history seeding (`setup.history_config` / `role: "model"` turns), or existing `BidiGenerateContent` integrations staying on `gemini-4-live`. |
| `gemini-3.5-live-translate-preview` | **`gemini-4-live-translate`** | Drop-in swap on `BidiGenerateContent` (~2x faster translation start in `<2s`, improved echo handling). |
| `gemini-3.5-transcribe-live` | **`gemini-transcribe-live-1`** | Drop-in swap on `BidiGenerateContent` (`gemini-3.5-transcribe-live` remains available as previous generation). |
| *(Full-duplex overlapping AV peer)* | **`gemini-live-duplex-1`** *(Stable)* | Live Interactions (`v1beta`) only—WebRTC recommended; **no** `BidiGenerateContent`. Paid tier only (Day-1 caps: 10 / 25 / 50 concurrent sessions). Do not use in always-on apps. |

---

## 2. Migrating to Gemini Live 1 (`gemini-live-1`) & Live Interactions (`v1beta`)

Choose **Live Interactions API (`v1beta` WebRTC or WebSocket)** as the default for new production apps and browser/mobile clients. Keep **`BidiGenerateContent` (`v1beta` WebSocket)** for third-party voice partner integrations, native 8 kHz telephony, `proactive_video: true`, or minimal-change upgrades of existing `ai.live.connect` codebases.

### Checklist (`legacy` / `gemini-4-live` → `gemini-live-1`)

- [ ] **Upgrade SDKs & pin `v1beta`**: Require `google-genai >= 3.7.0` (Python) or `@google/genai >= 3.7.0` (TypeScript/JavaScript) with `api_version="v1beta"` / `apiVersion: "v1beta"` (`http_options={"api_version": "v1beta"}` / `{ httpOptions: { apiVersion: "v1beta" } }`). Versions `>= 3.7.0` work at runtime with Python dicts / untyped JS objects; full TypeScript and typed Python Live Interactions schemas require the latest SDK release. Omitting `v1beta` returns `404`.
- [ ] **Verify access, storage & retention**: `gemini-live-1` requires a **Paid-tier** Gemini API key (including Google AI Studio) and requires **`"store": false`** on all Live Interactions calls. Active in-memory session state lasts up to **24 h from creation**, expires after **1 h with no connected client**, and does not survive host task restarts (disconnected sessions cannot be resumed past 1 h). Stay on `gemini-4-live` for Free tier or conversation history seeding; `BidiGenerateContent` ZDR users should avoid `SessionResumptionConfig`.
- [ ] **Remove invalid / deprecated fields & fix `thinking_level` casing**:
  - Remove `thinkingBudget` / `thinking_budget` and `XHIGH`.
  - Match `thinking_level` / `thinkingLevel` casing to the API surface: **lowercase** (`"minimal"` default, `"low"`, `"medium"`, `"high"`) on Live Interactions; **UPPERCASE** (`"MINIMAL"`, `"LOW"`, `"MEDIUM"`, `"HIGH"`) on `BidiGenerateContent` (lowercase fails with close `1007` and TS errors).
  - Remove `enable_affective_dialog` and `proactive_audio: false` (unsupported/rejected; `proactive_audio` is always on).
- [ ] **Fix `speech_config` shape, default voice & voice replication**: On Live Interactions, pass `speech_config` as an **array**, e.g. `[{"voice": "Fola", "language": "en-US"}]`—a flat object fails validation. **`Fola`** is the default voice on both `gemini-live-1` and `gemini-live-duplex-1`, including when `speech_config` is omitted. Tier 3 custom voice replication is supported on **both `gemini-live-1` and `gemini-4-live`** (not `gemini-live-duplex-1`).
- [ ] **Adopt WebRTC + interaction-scoped `auth_tokens` for browser/mobile clients**: Do **not** embed `GEMINI_API_KEY` in client apps or build custom WebSocket audio proxies when Live Interactions WebRTC fits. Mint the interaction on your backend (`POST /v1beta/interactions` with `"store": false`, omit `input`), create an ephemeral token (`POST /v1beta/interactions/{id}/auth_tokens`, 30 min default, 20 h max; revoke via `DELETE /v1beta/interactions/{id}/auth_tokens/{token}`), and connect from the browser via `InteractionWebRTCTransport`.
- [ ] **Check `audio_config` & VAD rules (Live Interactions)**: `vad_mode: "manual"` is **`gemini-live-1` WebSocket only**—rejected on WebRTC and cannot be combined with `start_of_speech_sensitivity`.
- [ ] **Update turn-completion, timeouts & tool cancellation**:
  - **Live Interactions**: Idle model streams suspend automatically and resume on new client input. Wait for `interaction.status_update` (`status: "idle"`) rather than the first `output.audio.stop` when thinking is enabled; handle `output.interrupted`, `output.transcript.start`/`.delta`/`.stop` (keyed by `transcript_id` + `source`), `function_call` → `function_result`, `usage_update`, and `interaction.requires_reconnection` (`session.detach()` + reconnect to the same `interaction.id`); ignore unrecognized or non-model `step.*` echoes.
  - **`BidiGenerateContent` (`gemini-live-1`)**: Client inactivity timeout is uniformly **120 s** across all `BidiGenerateContent` models. Always guard `if response.server_content:` in Python receive loops and read `output_audio_transcription` (never `response.text`) on `AUDIO`-only sessions. Intermediate spoken updates emit `generation_complete: true`; **`turn_complete: true`** fires when the full multi-step turn is idle (`server_content.interaction_status` is **not** populated on `gemini-live-1`, unlike `gemini-4-live`). `tool_call_cancellation` is only emitted on interruption for functions explicitly declared `behavior: "BLOCKING"` in default/`"MINIMAL"` mode (never for `NON_BLOCKING` / default-behavior functions, and never under `"LOW"` / `"MEDIUM"` / `"HIGH"`).
- [ ] **Account for day-1 mid-session tool update caveat**: Under `"low"` / `"medium"` / `"high"` (`"LOW"` / `"MEDIUM"` / `"HIGH"` on `BidiGenerateContent`) thinking, declare **at least one custom function** at initial setup if you plan to update custom tools mid-session (`"minimal"` / omitted thinking supports adding tools from a tool-less start). On Live Interactions, `interaction.update` is supported on `gemini-live-1` API-key sessions only (rejected on `auth_tokens/...`).
- [ ] **Check media & caching rules**: Inline media only on `gemini-live-1` (no File API URIs). Keep raw `input.video.append` JPEGs under **~48 KiB** over WebRTC DataChannel (64 KiB SCTP limit). Implicit context caching gives a 95% input discount; explicit caching is unsupported.

### Minimal Live Interactions Migration Example (Python & TypeScript)

```python
from google import genai

client = genai.Client(http_options={"api_version": "v1beta"})
interaction = client.interactions.create(
    model="gemini-live-1",
    store=False,
    system_instruction="You are a helpful, concise voice assistant.",
    tools=[{"type": "google_search"}],
    generation_config={
        "thinking_level": "low",
        "speech_config": [{"voice": "Fola", "language": "en-US"}],
    },
    api_version="v1beta",
)
token = client.interactions.auth_tokens.create(interaction.id, api_version="v1beta")

# Server-to-server WebSocket:
# async with client.aio.interactions.connect(interaction.id, api_version="v1beta") as session:
#     await session.send({"event_type": "input.audio.append", "data": pcm_16k_b64})
#     async for event in session.receive():
#         ...
```

```typescript
// Server (Node.js) + Browser WebRTC:
import { GoogleGenAI, InteractionWebRTCTransport } from "@google/genai";

const serverAi = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, apiVersion: "v1beta" });
const interaction = await serverAi.interactions.create({
  model: "gemini-live-1",
  store: false,
  system_instruction: "You are a helpful, concise voice assistant.",
  tools: [{ type: "google_search" }],
  generation_config: {
    thinking_level: "low",
    speech_config: [{ voice: "Fola", language: "en-US" }],
  },
  api_version: "v1beta",
});
const { auth_token } = await serverAi.interactions.authTokens.create(interaction.id, { api_version: "v1beta" });

// Browser:
const mediaStream = await navigator.mediaDevices.getUserMedia({
  audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
});
const clientAi = new GoogleGenAI({ apiKey: auth_token, apiVersion: "v1beta" });
const transport = new InteractionWebRTCTransport({ mediaStream, audioElement });
const session = await clientAi.interactions.connect(
  interaction.id,
  { transport, api_version: "v1beta" },
  { timeout_ms: 30_000 },
);
```

---

## 3. Adopting Gemini Live Duplex 1 (`gemini-live-duplex-1`)

Use `gemini-live-duplex-1` (Stable) for full-duplex overlapping AV peers (brainstorming, live critique, screen co-working, hands-free coaching, interactive companions). Do **not** use in always-on applications—continuous audio/video capture can capture bystanders, so notify end users and obtain any consent required by law.

### Key Differences & Current Limitations vs `gemini-live-1`

- [ ] **Live Interactions (`v1beta`) only**: `BidiGenerateContent` is **not** supported. Paid tier only (including Google AI Studio; Day-1 caps: `10` / `25` / `50` concurrent active sessions across Paid Tiers 1 / 2 / 3), `"store": false`, SynthID audio watermarking, automatic server-side context compaction, no custom voice replication. Active in-memory state lasts up to 24 h from creation, expires after 1 h with no connected client, and does not survive host task restarts.
- [ ] **Languages**: Optimized for English with preset voices (default `Fola`). Performance, consistency, and voice quality in other languages may vary. For 70+ languages, use `gemini-live-1`.
- [ ] **Never pass `thinking_level: "minimal"`**: Rejected with `INVALID_ARGUMENT`. Use lowercase `"low"`, `"medium"` (default), or `"high"`.
- [ ] **Remove unsupported events & modes**: `vad_mode: "manual"`, `interaction.update`, discrete `input` turns, `input.audio.activity_start` / `activity_end` / `stop` (avoid `input.audio.stop`), `output.interrupted` (intentionally omitted), and native 8 kHz / mu-law telephony audio (upsample to 16 kHz PCM).
- [ ] **WebRTC preferred — media & billing hygiene**: Enable `echoCancellation`, `noiseSuppression`, and `autoGainControl` (or use headphones). Soft-mute audio with `session.transport.setAudioEnabled(!muted)`. To disable video, **stop or remove the video track**—never use `setVideoEnabled(false)` or `track.enabled = false` (keeps streaming 1 FPS black frames and keeps `$0.105/min` audio+video billing active). Note: WebRTC sessions ending with no conversation incur a 15-second minimum once per `interaction.id`.
- [ ] **Direct WebSocket keepalive & playback**: Idle Live Interactions streams suspend automatically and resume on new client input, but direct WebSocket clients on `gemini-live-duplex-1` must still stream continuous zero-PCM (`0x00`) 16 kHz mono `input.audio.append` chunks every **100–500 ms** during silence, mute, or tools so full-duplex inference does not stall (silence bills as active time; call `session.complete()` when done). Capture `sendError` in Node.js keepalive loops so early send errors skip post-speech waits / `session.complete()` and rethrow. Output streams ~2–3 s faster than real time with no `output.interrupted`—keep playback buffers near **~250 ms** and never hard-cut playback on client-side VAD.
- [ ] **Overlapping captions, tools & reconnection**: Build a **3-row Rolling Captions UI** keyed by `transcript_id` + `source` (`interaction.status_update` carries cumulative usage). Keep client tools fast (`<15–20 s`)—active tools persist across barge-in with no server cancellation event. On `interaction.requires_reconnection`, keep `MediaStream` tracks alive, call `session.detach()`, and reconnect to the same `interaction.id`.
- [ ] **Tuning duplex behavior**: Fetch verbatim `system_instruction` soft-steering blocks from [`https://aistudio.google.com/docs/live-api/duplex#tuning-duplex-behavior`](https://aistudio.google.com/docs/live-api/duplex#tuning-duplex-behavior). Append verbatim block(s) after your persona prompt separated by `\n\n` (`f"{persona}\n\n{knob}"`), place Backchannel (BC) first then `\n\n` then Interruption (INT), avoid leading indentation or altering punctuation (keep the exact em-dash in `stalls—even` inside `Interruption: LOW`), remove conflicting persona rules, and set at session start only (cannot be toggled mid-session). `LOW` / `HIGH` blocks are best-effort soft steering rather than strict gates (`HIGH` steering and interruption restraint are more pronounced than `Backchannel: LOW`, which can still emit frequent mid-turn backchannels on long user turns).

---

## 4. Staying on or Migrating to `gemini-4-live` (`BidiGenerateContent`)

Keep or target **`gemini-4-live`** (`BidiGenerateContent` WebSocket on `v1beta`) **only** when specifically required for **Free tier** access, **conversation history seeding** (`setup.history_config` / `send_client_content` with explicit `role: "model"` turns), or existing `BidiGenerateContent` integrations staying on `gemini-4-live`. (ZDR users on `BidiGenerateContent` should avoid `SessionResumptionConfig`.)

### `gemini-4-live` Protocol Checklist

- [ ] Pin `v1beta` at the client level (`genai.Client(http_options={"api_version": "v1beta"})` / `new GoogleGenAI({ httpOptions: { apiVersion: "v1beta" } })`).
- [ ] Remove `thinking_budget`, `XHIGH`, `enable_affective_dialog`, and `proactive_audio: false`.
- [ ] **Fast default mode** (`thinking_level` omitted or `"MINIMAL"`): Standard `turn_complete` lifecycle; supports both `NON_BLOCKING` (default) and explicit `BLOCKING` tools plus response scheduling (`SILENT`, `WHEN_IDLE`, `INTERRUPT`). Always use **UPPERCASE** `thinking_level` / `thinkingLevel` on `BidiGenerateContent` (lowercase fails with close `1007` and TS errors).
- [ ] **Background reasoning mode** (`thinking_level`: `"LOW"`, `"MEDIUM"`, or `"HIGH"`): All function declarations **must** set `behavior="NON_BLOCKING"` (`BLOCKING` and scheduling return errors), and clients **must** track `server_content.interaction_status` (`serverContent?.interactionStatus` in JS/TS; `"IN_PROGRESS"` vs `"IDLE"`) rather than `turn_complete` alone.
- [ ] **Receive-loop guards, voice replication & history seeding**: Guard `if message.server_content:` and read `output_audio_transcription` (not `response.text`) on `AUDIO`-only sessions. Tier 3 custom voice replication is supported on both `gemini-live-1` and `gemini-4-live`. `send_client_content` works across the full session with `user`/`model` roles (`turn_complete=True` interrupts active generation); `send_context_update` / `sendContextUpdate` updates `system_instruction` / `tools` mid-session.
- [ ] **Telephony, timeout & zero-byte PCM filtering**: 120 s client inactivity timeout; supports native `audio/pcm;rate=8000` telephony VAD; filter empty or `<= 4`-byte all-zero leading 24 kHz PCM chunks before resampling or TTFA measurement.

### `gemini-4-live` Background Reasoning Example (`server_content.interaction_status`)

```python
import asyncio
from google import genai
from google.genai import types

client = genai.Client(http_options={"api_version": "v1beta"})

search_flights = types.FunctionDeclaration(
    name="search_flights",
    description="Searches for available flights to a destination.",
    behavior="NON_BLOCKING",
    parameters={
        "type": "OBJECT",
        "properties": {"destination": {"type": "STRING"}},
        "required": ["destination"],
    },
)

config = types.LiveConnectConfig(
    response_modalities=["AUDIO"],
    output_audio_transcription=types.AudioTranscriptionConfig(),
    speech_config=types.SpeechConfig(
        voice_config=types.VoiceConfig(
            prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name="Fola")
        )
    ),
    thinking_config=types.ThinkingConfig(thinking_level="LOW"),
    tools=[types.Tool(function_declarations=[search_flights])],
)

async def main():
    async with client.aio.live.connect(model="gemini-4-live", config=config) as session:
        async for message in session.receive():
            if message.server_content:
                sc = message.server_content
                if sc.model_turn:
                    for part in sc.model_turn.parts:
                        if part.inline_data:
                            pass  # Process 24 kHz PCM audio chunk
                if sc.output_transcription:
                    print("Gemini:", sc.output_transcription.text)
                if sc.interaction_status in (types.InteractionStatus.IDLE, "IDLE"):
                    print("Session is idle and ready for user input.")
            if message.tool_call:
                for call in message.tool_call.function_calls:
                    await session.send_tool_response(
                        function_responses=[
                            types.FunctionResponse(
                                id=call.id,
                                name=call.name,
                                response={"result": "Flight DL 145 ($145)"},
                            )
                        ]
                    )

if __name__ == "__main__":
    asyncio.run(main())
```

---

## 5. Migrating to Gemini 4 Live Translate (`gemini-3.5-live-translate-preview` → `gemini-4-live-translate`)

Drop-in model string swap on `BidiGenerateContent` (`v1beta`) delivering `<2s` translation start (~2x faster) and improved speaker echo handling across 70+ languages (4,900+ pairs; `16,384` input / `32,768` output tokens).

- [ ] Pin `v1beta` on the client and swap `gemini-3.5-live-translate-preview` → `gemini-4-live-translate`.
- [ ] Keep `translation_config` (`target_language_code`, optional `echo_target_language`, default `false`).
- [ ] **Voice**: Omit `speech_config` for default instant speaker voice replication, or set `speech_config.voice_config.prebuilt_voice_config.voice_name` (as a sibling of `translationConfig` inside `generationConfig` in raw WebSockets—never nested inside `translationConfig`) for a fixed preset voice (e.g. `Fola`). Voices API custom voices (`voice_...` / `voicekey_...`) fail with `400 INVALID_ARGUMENT`.
- [ ] Optional setup-time `system_instruction` for glossaries/register (setup-only). Tools, thinking, and text input are unsupported.

---

## 6. Migrating to Gemini Transcribe Live 1 (`gemini-3.5-transcribe-live` → `gemini-transcribe-live-1`)

Drop-in model string swap on `BidiGenerateContent` (`v1beta`; `gemini-3.5-transcribe-live` remains available as previous generation) with lower turn-taking latency and improved telephony, noisy-environment, short-reply, and alphanumeric-code accuracy.

- [ ] Pin `v1beta` on the client and swap `gemini-3.5-transcribe-live` → `gemini-transcribe-live-1` (raw WebSockets: `models/gemini-transcribe-live-1`).
- [ ] Stream native 8 kHz (`audio/pcm;rate=8000`) or 16 kHz (`audio/pcm;rate=16000`) 16-bit LE PCM (up to **10 min** continuous streaming; `32,768` input / `8,192` output tokens; 88 languages with auto-detection in `input_transcription.language_code`; up to 1,000 `custom_vocabulary` terms).
- [ ] **SMART mode (`mode: "SMART"`)**: Replace (do not append) the active document buffer on finalized `input_transcription.text`, treat unset/`None` as `""`, keep `interim_input_transcription` separate, and account for the `8,192`-token per-turn output cap (~30+ KiB documents may truncate).
- [ ] **Unsupported (`400 INVALID_ARGUMENT`)**: Do not pass `word_timestamp=true` or `diarization=true` in `input_audio_transcription`.
- [ ] **Raw WebSocket ephemeral tokens**: Connect `POST /v1beta/auth_tokens` tokens to `BidiGenerateContentConstrained` (connecting to `BidiGenerateContent` fails with WS `1008`).
- [ ] **Pricing & rate limits**: Free tier available (`50K` TPM); Paid tier `$2.50` / 1M audio input tokens (`$0.0038/min`) and `$15.00` / 1M text output tokens (`$0.0026/min`, blended `~$0.0064/min` / `$0.38/hr`); Tier 1 `200K`, Tier 2 `1M`, Tier 3 `2M` TPM.
