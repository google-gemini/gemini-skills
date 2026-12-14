# Gemini Live API Migration & Upgrading Reference

Step-by-step checklists and protocol deltas for migrating legacy Live API models (Gemini 2.0, 2.5, 3.1, 3.5 Live Translate, 3.5 Transcribe Live, and 3.8 Live) to **Gemini 4 Live** (`gemini-4-live`), **Gemini 4 Live Translate** (`gemini-4-live-translate`), and **Gemini Transcribe Live 1** (`gemini-transcribe-live-1`).

For full hosted documentation, fetch:
- [Gemini 4 Live Model Card & Migration Guide](https://aistudio.google.com/docs/models/gemini-4-live.md) (`#migrating`)
- [Gemini 4 Live Translate Model Card & Migration Guide](https://aistudio.google.com/docs/models/gemini-4-live-translate.md) (`#migrating`)
- [Gemini Transcribe Live 1 Model Card](https://aistudio.google.com/docs/models/gemini-transcribe-live-1.md) and [Live Transcription Guide](https://aistudio.google.com/docs/live-api/live-transcribe.md)
- [Thinking in the Live API Guide](https://aistudio.google.com/docs/live-api/thinking.md)

---

## 1. Model Replacements

`gemini-4-live` unifies **both** `gemini-3.8-live` and `gemini-3.8-live-extended-thinking` on a single endpoint—select fast default mode or deeper background reasoning mode via `thinking_level`. `gemini-4-live-translate` replaces `gemini-3.5-live-translate-preview`, and `gemini-transcribe-live-1` is the GA drop-in upgrade for `gemini-3.5-transcribe-live`.

| Legacy Model | Replacement | Notes |
| :--- | :--- | :--- |
| `gemini-3.8-live` | `gemini-4-live` | Omit `thinking_level` or set `MINIMAL` for fast default mode (>3x faster Time to First Audio) |
| `gemini-3.8-live-extended-thinking` | `gemini-4-live` | Set `thinking_level` to `LOW`, `MEDIUM`, or `HIGH` for background reasoning |
| `gemini-3.5-live-translate-preview` | `gemini-4-live-translate` | Drop-in swap (~2x faster translation start in <2s, improved speaker echo handling) |
| `gemini-3.5-transcribe-live` | `gemini-transcribe-live-1` | Drop-in swap (`gemini-3.5-transcribe-live` remains available as previous generation): lower turn-taking latency, native 8 kHz & 16 kHz PCM, 88 languages, up to 1,000 `custom_vocabulary` terms, and SMART multi-turn voice editing |
| `gemini-3.1-flash-live-preview` | `gemini-4-live` | Upgrades to unified Gemini 4 Live (default async tool calling & full-session client content) |
| `gemini-2.5-flash-native-audio-preview-12-2025` | `gemini-4-live` | Upgrades to Gemini 4 Live native audio dialogue |
| `gemini-live-2.5-flash-preview` / `gemini-2.0-flash-live-001` | `gemini-4-live` | Deprecated preview models |

---

## 2. Migrating to Gemini 4 Live — Fast Default Mode (`gemini-4-live`)

Use `gemini-4-live` with `thinking_level` omitted or set to `"minimal"` (`MINIMAL`) for the lowest latency (>3x faster Time to First Audio than `gemini-3.8-live`) and standard `turn_complete` lifecycle.

### Migration Checklist (`gemini-3.8-live` / `3.1` / `2.5` / `2.0` → `gemini-4-live`)

- [ ] **SDK & `v1beta` routing**: Upgrade to `google-genai >= 3.2.0` (Python) or `@google/genai >= 3.2.0` (JS/TS). SDKs `>= 3.0.0` default to `v1`, while the Live API (`BidiGenerateContent`), Ephemeral Tokens (`POST /v1beta/auth_tokens`), and Voices API (`GET /v1beta/voices`) require `v1beta` (omitting it returns `404` on WebSocket connect). Always pin `v1beta` at the **client** level (`genai.Client(http_options=...)`) rather than inside `LiveConnectConfig(http_options=...)` so code works consistently across both Python 3.10 (`google-genai 2.33.0`, where `LiveConnectConfig.http_options` raises `ValueError`) and Python 3.11+ (`google-genai >= 3.x`):
  - Python: `client = genai.Client(http_options={"api_version": "v1beta"})`
  - JS/TS: `const ai = new GoogleGenAI({ httpOptions: { apiVersion: "v1beta" } });`
- [ ] **Model string**: Update your model string to `gemini-4-live`.
- [ ] **Thinking configuration**: Omit `thinking_level` (or set `thinking_level="minimal"` / `MINIMAL`) for fast default mode. Remove any legacy `thinking_budget` (not supported) and do not pass `XHIGH` (not supported).
- [ ] **Asynchronous function calling**: Async execution (`behavior: NON_BLOCKING`) is the default function calling mode. In fast default (`MINIMAL`) mode, explicit synchronous `behavior: BLOCKING` declarations and function response scheduling (`SILENT`, `WHEN_IDLE`, `INTERRUPT`) remain supported.
- [ ] **Client content updates**: `send_client_content` is supported throughout the entire session lifecycle with explicit roles (`user` or `model`). Setting `turn_complete=true` unconditionally interrupts active model generation. If you send content without `turn_complete`, the server waits for subsequent messages before responding.
- [ ] **Proactive audio**: Permanently enabled. Remove `proactive_audio: false` (setting it returns an error).
- [ ] **Affective dialogue**: Removed from the API. Remove any `enable_affective_dialog` configurations from your code.
- [ ] **Turn coverage**: Defaults to `TURN_INCLUDES_AUDIO_ACTIVITY_AND_ALL_VIDEO`. Video frames are sent to the model by default, so only send frames when needed to manage context and cost.
- [ ] **Response modalities & tools**: Audio is the supported response modality (`response_modalities=["AUDIO"]`); enable `output_audio_transcription` for text transcripts. Context window is 128K input (`131,072`) / 64K output (`65,536`). Google Maps, Code Execution, and URL Context are not supported (`google_search` and custom `function_declarations` are supported).

---

## 3. Migrating to Background Reasoning on Gemini 4 Live (`LOW` / `MEDIUM` / `HIGH`)

When migrating from `gemini-3.8-live-extended-thinking`—or enabling deeper background reasoning on `gemini-4-live`—use `gemini-4-live` with `thinking_level` set to `"low"`, `"medium"`, or `"high"` (`LOW`, `MEDIUM`, `HIGH`). The model runs background reasoning and asynchronous tools while speaking natural conversational updates (e.g., *"Checking flight options now..."*).

### Upgrading Checklist & Protocol Deltas

- [ ] **SDK & `v1beta` routing**: Use `google-genai >= 3.2.0` (Python) or `@google/genai >= 3.2.0` (JS/TS) with `v1beta` explicitly configured on the client.
- [ ] **Model string & thinking level**: Set `model="gemini-4-live"` and `thinking_config=types.ThinkingConfig(thinking_level="low")` (`"low"` | `"medium"` | `"high"` / `LOW` | `MEDIUM` | `HIGH`). Omitting `thinking_level` or setting `"minimal"` runs fast default mode instead; `thinking_budget` and `XHIGH` are not supported.
- [ ] **Asynchronous reasoning protocol**: In `LOW`/`MEDIUM`/`HIGH` mode, `turnComplete: true` no longer indicates that the model is idle. The server may continue processing background reasoning or tool calls. Keep listening for subsequent server messages (such as tool calls or audio frames) after `turnComplete: true` arrives.
- [ ] **Monitoring `server_content.interaction_status`**: Check `message.server_content.interaction_status` (Python) / `message.serverContent?.interactionStatus` (JS/TS) to determine current server state:
  - `IN_PROGRESS`: The server is actively processing user input, running background reasoning, or awaiting responses for asynchronous tool calls. Additional model output or tool calls may follow.
  - `IDLE`: The server has finished all processing, reasoning, and tool calls. The session is idle and waiting for user input.
- [ ] **Asynchronous function calling**: All function declarations **must** set `behavior: NON_BLOCKING`. Synchronous `BLOCKING` mode and function response scheduling (`SILENT`, `WHEN_IDLE`, `INTERRUPT`) are not supported in `LOW`/`MEDIUM`/`HIGH` mode and return errors.
- [ ] **Client content updates**: `send_client_content` is supported throughout the entire session lifecycle with explicit roles (`user` or `model`). Setting `turn_complete=true` immediately interrupts active generation.
- [ ] **Proactive audio**: Permanently enabled. Setting `proactive_audio: false` returns an error.

---

## 4. SDK Implementation Examples (`gemini-4-live` Background Reasoning)

### Python

```python
import asyncio
from google import genai
from google.genai import types

client = genai.Client(http_options={"api_version": "v1beta"})
model = "gemini-4-live"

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
    thinking_config=types.ThinkingConfig(thinking_level="low"),
    tools=[types.Tool(function_declarations=[search_flights])],
)

async def main():
    async with client.aio.live.connect(model=model, config=config) as session:
        async for message in session.receive():
            status = (
                message.server_content.interaction_status
                if message.server_content
                else None
            )

            # 1. Play spoken conversational updates or final audio response
            if message.server_content and message.server_content.model_turn:
                for part in message.server_content.model_turn.parts:
                    if part.inline_data:
                        # Process 24kHz PCM audio chunk
                        pass

            # 2. Execute asynchronous non-blocking tool call
            if message.tool_call:
                for call in message.tool_call.function_calls:
                    response = types.FunctionResponse(
                        id=call.id,
                        name=call.name,
                        response={"result": "Flight DL 145 ($145)"},
                    )
                    await session.send_tool_response(function_responses=[response])

            # 3. Session is idle only when server_content.interaction_status is IDLE
            if status in (types.InteractionStatus.IDLE, "IDLE"):
                print("Session is idle and ready for user input.")

if __name__ == "__main__":
    asyncio.run(main())
```

### JavaScript / TypeScript

```javascript
import { GoogleGenAI } from '@google/genai';

const ai = new GoogleGenAI({ httpOptions: { apiVersion: 'v1beta' } });
const model = 'gemini-4-live';

const searchFlights = {
  name: 'search_flights',
  description: 'Searches for available flights to a destination.',
  behavior: 'NON_BLOCKING',
  parameters: {
    type: 'OBJECT',
    properties: { destination: { type: 'STRING' } },
    required: ['destination'],
  },
};

const session = await ai.live.connect({
  model,
  config: {
    responseModalities: ['audio'],
    thinkingConfig: { thinkingLevel: 'low' },
    tools: [{ functionDeclarations: [searchFlights] }],
  },
  callbacks: {
    onmessage: async (message) => {
      // 1. Play spoken conversational updates or final audio response
      if (message.serverContent?.modelTurn?.parts) {
        for (const part of message.serverContent.modelTurn.parts) {
          if (part.inlineData) {
            // Process base64 24kHz PCM audio chunk
          }
        }
      }

      // 2. Execute asynchronous non-blocking tool call
      if (message.toolCall?.functionCalls) {
        for (const call of message.toolCall.functionCalls) {
          session.sendToolResponse({
            functionResponses: [{
              id: call.id,
              name: call.name,
              response: { result: 'Flight DL 145 ($145)' },
            }],
          });
        }
      }

      // 3. Session is idle only when serverContent?.interactionStatus === 'IDLE'
      if (message.serverContent?.interactionStatus === 'IDLE') {
        console.log('Session is idle and waiting for input.');
      }
    },
  },
});
```

---

## 5. Migrating to Gemini 4 Live Translate (`gemini-3.5-live-translate-preview` → `gemini-4-live-translate`)

Upgrading from `gemini-3.5-live-translate-preview` to `gemini-4-live-translate` is a drop-in model string swap delivering ~2x faster translation start (under 2 seconds) and improved speaker echo handling across 70+ languages (4,900+ language pairs). Context window is 16K input (`16,384`) / 32K output (`32,768`).

- [ ] **SDK & `v1beta` routing**: Use `google-genai >= 3.2.0` / `@google/genai >= 3.2.0` with `v1beta` explicitly configured on the client.
- [ ] **Model string**: Swap `gemini-3.5-live-translate-preview` → `gemini-4-live-translate`.
- [ ] **Translation config**: Keep `translation_config` with `target_language_code` and optional `echo_target_language` (defaults to `false`).
- [ ] **Optional preset voice selection**: Omit `speech_config` to keep default instant voice replication (mirrors each speaker's tone, pacing, and pitch). To lock a fixed preset voice from the 2,000+ preset voice library, set `speech_config.voice_config.prebuilt_voice_config.voice_name` (as a sibling of `translation_config` inside `generationConfig` in raw WebSockets—**not** nested inside `translationConfig`). List preset voices with `client.voices.list(type_=["prebuilt"])` (Python), `ai.voices.list({ type: ["prebuilt"] })` (JS/TS), or `GET /v1beta/voices?type=prebuilt`.
- [ ] **No Voices API custom voices**: Voices created via `POST /v1beta/voices` (`voice_...` / `voicekey_...`) are **not** supported on `gemini-4-live-translate` and fail at setup with `400 INVALID_ARGUMENT`.
- [ ] **Optional setup-time `system_instruction`**: Provide custom glossaries, domain terminology, or formality/register guidance at setup time (setup-only; mid-session updates are not supported).
- [ ] **Unsupported features**: Tools, thinking, and text input are not supported on `gemini-4-live-translate`.

---

## 6. Migrating to Gemini Transcribe Live 1 (`gemini-3.5-transcribe-live` → `gemini-transcribe-live-1`)

Upgrading from `gemini-3.5-transcribe-live` to `gemini-transcribe-live-1` is a drop-in model string swap (`gemini-3.5-transcribe-live` remains available as previous generation) with lower turn-taking latency and improved telephony, noisy-environment, short-reply, and alphanumeric-code accuracy. See [Live Transcription Guide](https://aistudio.google.com/docs/live-api/live-transcribe.md), [Gemini Transcribe Live 1 Model Card](https://aistudio.google.com/docs/models/gemini-transcribe-live-1.md), [Pricing](https://aistudio.google.com/docs/pricing#gemini-transcribe-1), and [Rate Limits](https://aistudio.google.com/docs/rate-limits#gemini-transcribe-1).

- [ ] **SDK & `v1beta` routing**: Use `google-genai >= 3.2.0` / `@google/genai >= 3.2.0` with `v1beta` explicitly configured on the client (`http_options={"api_version": "v1beta"}` / `{ httpOptions: { apiVersion: "v1beta" } }`).
- [ ] **Model string**: Swap `gemini-3.5-transcribe-live` → `gemini-transcribe-live-1` (raw WebSockets: `models/gemini-transcribe-live-1`).
- [ ] **Audio input & session limits**: Stream native 8 kHz (`audio/pcm;rate=8000`) or 16 kHz (`audio/pcm;rate=16000`) 16-bit little-endian PCM. Sessions support up to **10 minutes** of continuous streaming (reconnect to continue) and `131,072` input / `65,536` output tokens.
- [ ] **Languages & custom vocabulary**: 88 languages with automatic language detection (`server_content.input_transcription.language_code` populated when available) and up to 1,000 terms in `custom_vocabulary`.
- [ ] **SMART mode & multi-turn voice editing (`mode: "SMART"`)**:
  - Voice editing across turns is enabled by default; optional initial `source_text` (up to 64 KiB) in setup is automatically updated after each turn.
  - **Replace, do not append**: `server_content.input_transcription.text` returns the entire cumulative/updated transcript so far on each finalized turn — replace your active document buffer instead of appending.
  - **Keep interim text separate**: `server_content.interim_input_transcription` streams the literal spoken instruction — do not overwrite the document buffer with interim text.
  - **Empty clear handling**: If a voice edit clears all text, `text` is unset (`None`/`undefined`) — treat it as `""`.
  - **Output cap**: Account for the effective `8,192`-token per-turn output cap for Live SMART voice editing (long documents ~30+ KiB may truncate).
- [ ] **Unsupported parameters (`400 INVALID_ARGUMENT`)**: Do not pass `word_timestamp=true` or `diarization=true` in `input_audio_transcription` (rejected with `400 INVALID_ARGUMENT` in all modes). Speaker diarization and `startOffset`/`endOffset` timestamps are not supported on the Live API.
- [ ] **Ephemeral tokens (raw WebSockets)**: When authenticating with an ephemeral token (`POST /v1beta/auth_tokens` with `bidiGenerateContentSetup`), connect to `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=${EPHEMERAL_TOKEN}` (connecting to `BidiGenerateContent` fails with WS `1008`).
- [ ] **Pricing & rate limits**: Free tier available (`50K` TPM); Paid tier `$2.50` / 1M audio input tokens (`$0.0038/min`) and `$15.00` / 1M text output tokens (`$0.0026/min`, blended `~$0.0064/min` / `$0.38/hr`); Tier 1 `200K`, Tier 2 `1M`, Tier 3 `2M` TPM (RPM/RPD not set).

---

## 7. New Capabilities to Adopt in `gemini-4-live`

- [ ] **Extended voice library (2,000+ preset voices) & Tier 3 voice replication**: List preset voices with `client.voices.list(type_=["prebuilt"])` / `ai.voices.list({ type: ["prebuilt"] })` / `GET /v1beta/voices?type=prebuilt` and pass via `speech_config.voice_config.prebuilt_voice_config.voice_name` (or `speech_config.voice_config.voice`). Paid Tier 3 also supports custom replicated voices (`voice_...` IDs or stateless `voicekey_...` keys created via `POST /v1beta/voices`) in `speech_config.voice_config.voice`, plus optional `speech_config.language_code` for language/regional accent selection. **Designed voices are not supported** (Voice Design and Voice Remixing are TTS-only).
- [ ] **Proactive Video**: Enable with `proactivity=types.ProactivityConfig(proactive_video=True)` (Python) or `proactivity: { proactiveVideo: true }` (JS/TS). Requires `realtime_input_config.turn_coverage` to be `TURN_INCLUDES_AUDIO_ACTIVITY_AND_ALL_VIDEO` (default) or `TURN_INCLUDES_ALL_INPUT` (incompatible with `TURN_INCLUDES_ONLY_ACTIVITY`).
- [ ] **Mid-session instruction and tool updates**: Update `system_instruction` and/or `tools` without reconnecting via `await session.send_context_update(system_instruction=..., tools=...)` (Python) or `session.sendContextUpdate({ systemInstruction: ..., tools: ... })` (JS/TS; wire message `BidiGenerateContentContextUpdate`; pass `tools=[]` to clear tools).
- [ ] **Upgraded 8kHz telephony VAD**: Stream `audio/pcm;rate=8000` for telephony integrations with improved VAD for noisy phone lines, short utterances, and barge-in. Note: telephony/resampler clients and TTFA timers should ignore empty or `<= 4`-byte all-zero leading 24kHz PCM chunks before resampling to 8kHz (or recording TTFA) to avoid clicks and skewed latency measurements.
