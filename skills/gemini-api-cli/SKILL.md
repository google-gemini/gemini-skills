---
name: gemini-api-cli
description: Call the Gemini API from the shell with gemini-api. Use for media generation (images, TTS, music, video), file and YouTube analysis, audio/video transcription, Deep Research, and sandboxed agents.
---

The `gemini-api` CLI exposes every Gemini API resource as a shell subcommand. Compared to `curl`: media and transcription commands decode output to disk and print only the file path, `-i` attaches local files or `files/<id>` URIs, `--jq` extracts fields in-process (raw strings by default, no external `jq`), `--dry-run` previews redacted HTTP requests offline, and list endpoints auto-paginate with `--all` (cap pages with `--max-pages N`; `--page-size` sets server page size).

## CLI vs SDK

**CLI for shell work, SDK for application code.** Use `gemini-api` from terminals, scripts, and CI jobs to generate media files, analyze local PDFs or recordings, run Deep Research, and manage agent sandboxes (`gemini-api` is a stateless Gemini API client, distinct from the deprecated `@google/gemini-cli` interactive coding agent). Use the Google GenAI SDKs (`gemini-api-dev`, `gemini-live-api-dev`, `genie-4-live-world`) when calls live inside application source or need bidirectional Live API / Live Interactions WebSockets or WebRTC.

## Install and auth

```sh
# macOS / Linux (set GEMINI_VERSION=<tag> to pin a release)
curl -fsSL https://raw.githubusercontent.com/google-gemini/gemini-api-cli/main/scripts/install.sh | bash
```

Credentials resolve in order (first match wins): `--api-key` / `--access-token` flags, `GEMINI_API_KEY` / `GEMINI_ACCESS_TOKEN` env vars, the OS keychain, then `~/.config/gemini-api/config.yaml`.

- Env var (agents and CI): `export GEMINI_API_KEY="..."`
- Workstation key: `gemini-api configure --api-key "..."` saves to the OS keychain. Pass `--no-keyring` or `GEMINI_NO_KEYRING=true` on headless Linux to use `config.yaml`; `gemini-api auth logout` clears stored keys.
- Active auth check: `gemini-api whoami` (add `-o json` for JSON) prints masked credentials and the winning source.

> **The #1 auth trap:** an exported `GEMINI_API_KEY` overrides credentials stored in the keychain or `config.yaml`, billing whichever project that env var belongs to. Check `gemini-api whoami` to see which source won, or run `env -u GEMINI_API_KEY gemini-api ...` to ignore the env var.

## Command structure

```text
gemini-api <intent> [prompt] [flags]          # task commands with model and modality presets
gemini-api <resource> <action> [flags]        # REST resource groups
```

Run `gemini-api --help` to list commands, or `<subcommand> --help` for flags and examples (`--usage` dumps a 45 KB KDL spec, so stick to `--help` to save context).

| Command | Key flags / actions | Default model & behavior |
|---|---|---|
| `generate [prompt]` | `-m`, `-i`, `--stdin`, `--system`, `--previous-interaction-id`, `--stream=false`, `--body` | `gemini-4-neon`; streams text deltas to stdout |
| `image [prompt]` | `-m`, `-i`, `--input-resolution` (low..ultra_high), `--mask`, `--background` (auto\|transparent\|opaque), `--task` (upscale\|svg_layering), `--aspect-ratio`, `--image-size` (1K..8K or WxH), `--output-mime-type` (image/jpeg\|image/png), `--thinking-level`, `--search` (web\|image\|web,image), `--previous-interaction-id`, `--out`, `--body` | `gemini-nano-banana-3`; writes all returned image(s) (incl. decomposed layers and `.svg` + `-preview.<ext>`), prints path(s) |
| `tts [text]` | `-m`, `-f`, `--stdin`, `-v`/`--voice` (default Kore, or `voice_<id>`), `--style`, `--voice-prompt`, `--multi-speaker`, `--language`, `--out` | `gemini-3.8-flash-tts`; speaks `text` verbatim (delivery in `--style`, persona in `-v`/`--voice-prompt`; `v0.5.0+`), writes 24 kHz WAV, prints path (interaction unstored) |
| `music [prompt]` | `-m`, `-f`, `--stdin`, `--out`, `--body` | `lyria-4`; writes 48 kHz stereo MP3 (or WAV via `--body`), prints path |
| `video [prompt]` | `-m`, `-i`, `--aspect-ratio`, `--resolution` (360p..4k), `--previous-interaction-id`, `--async`, `--resume`, `--out`, `--body` | `gemini-omni-1.2-flash` (pass `-m` on `≤ v0.4.5`); polls until done, writes MP4, prints path (`upscale` via `--body`) |
| `analyze [question]` | `-i` (required, repeatable), `--stdin`, `--system`, `-m` | `gemini-4-neon`; answers over PDFs, media, CSV/text, YouTube URLs (unstored) |
| `decide [question]` | `-m`, `-i` (repeatable), `--stdin`, `--mime-type`, `--body`, `--schema` | `gemini-decision-2`; evaluates calibrated yes/no, choice, and rubric score questions with 0 output tokens |
| `transcribe` | `-m`, `-i` (required, repeatable), `--format` (md, text, json, srt), `--no-speakers`, `--no-timestamps`, `--out` | `gemini-transcribe-1` (audio; up to 8h, 15m with speaker labels — pass `--no-speakers` for longer audio; runs synchronously) or `gemini-4-neon` (video); writes `--out` (or `./transcript-*`), prints path (unstored) |
| `agent` | `run`, `status`, `cancel`, `delete-interaction`; `create`, `list`, `get`, `delete` | Runs models or managed agents; manages custom agent definitions |
| `voices` | `create [--store] -v '<json>'`, `list [--all]`, `get <id>`, `delete <id>` | Designs/remixes (`prompted`) or replicates (`replicated`, via `--body @file.json`) custom voices (`v0.5.0+`); `list` filters catalog, `get`/`delete` are custom-only |
| `files` | `upload [--wait]`, `list`, `get`, `generated-files-list`, `register`, `delete` | Uploads reusable `files/<id>` URIs (48h TTL; up to 2 GB, 50 MB PDFs) |
| `models` | (bare), `list [--all]`, `get <id>` | Bare `models` prints an offline catalog; `list` and `get` query the live API |
| `environments` | `create`, `list`, `get`, `delete`, `files` (`list`, `upload`, `download`), `connect`, `poll`, `serve` | Remote sandboxes and workspace snapshots (`credentials`, `webhooks`, `triggers` for agent infra) |

**Model selection:** use `gemini-4-neon` (default; frontier-level intelligence with fast end-to-end task completion — paid tier; pass `-m gemini-helium` on free tier), `gemini-helium` (fast, token-efficient execution), `gemini-4-carbon` (hardest reasoning and coding), or `gemini-3.5-flash-lite` (high throughput); for images, `gemini-nano-banana-3` (default, paid tier), `gemini-nano-banana-2.1`, `gemini-3.1-flash-lite-image`, or `gemini-3-pro-image`; for music, `lyria-4` (default, paid tier; `lyria-3.5` for image-to-music via `--body`, `lyria-3-clip-preview` for 30s clips); for video, `gemini-omni-1.2-flash`; for audio transcription, `gemini-transcribe-1`; for calibrated decisions, `gemini-decision-2`. Avoid deprecated `gemini-4-argon`, `gemini-2.5-*`, `gemini-2.0-*`, `gemini-1.5-*`, and retired `lyria-realtime-exp` models.

## Global flags

| Flag | Purpose |
|---|---|
| `-o`, `--output-format` | `pretty` (default), `json`, `toon`, `yaml`, `table` |
| `-q`, `--jq` | Filter JSON output with a built-in jq expression (`--raw-output` is true by default) |
| `--agent-mode` | Compact TOON on stdout and structured JSON errors on stderr |
| `--no-interactive` | Disable prompts, TUI forms, and `explore` |
| `--dry-run` | Validate inputs and preview redacted HTTP requests offline (human preview on stderr; `-o json` or `--jq` writes JSON to stdout) |
| `-d`, `--debug` | Log HTTP request and response details to stderr |

Exit codes: 0 ok, 1 runtime or API error (`video` polling, `image`/`music`, `tts`, `transcribe`, and `analyze` also exit 1 on failed/incomplete runs; `generate`, `agent run`, and `agent status` exit 0 and report state in `.status`), 2 usage or validation error, 3 auth error. See `gemini-api --help-global` for `--server-url` and auth flags; pagination flags (`--all`/`-a`, `--max-pages`, `--page-size`, `--page-token`) live on `<resource> list --help`.

## Output

Media (`image`, `tts`, `music`, `video`) and `transcribe` write files locally and print only the file path on stdout (when `image` returns multiple outputs—such as layer decomposition, multi-object cutouts, multi-image `--task upscale`, or `--task svg_layering` returning `<stem>.svg` + `<stem>-preview.<ext>`—every file is written with its returned extension and printed one path per line; use `--jq .path` for only the primary path or `--jq '(.paths // [.path])[]'` to iterate safely across single- and multi-image outputs). Adding `-o json` still writes the file(s) and prints metadata: `{kind, path, size_bytes, mime_type, response_id, status}` on `image`/`music`/`video` (plus `{paths, artifacts, count}` when `image` writes multiple files, where `path` is the first/primary file, and optional `{citations, text}` when grounded or interleaved), `{model, path, mime_type, size_bytes, usage}` (plus `voice_id` with `--voice-prompt`, `warnings` if any, and `sample_rate`/`channels` on raw PCM) on `tts`, and `{model, format, results: [{input, path, size_bytes, model, mime_type}]}` on `transcribe`.

**Streaming and JSON shape:** `generate` and `agent run` stream plain reply text by default, so `-o json` alone emits `{"data": ...}` NDJSON SSE events. Pass `--stream=false -o json` for one JSON object `{id, status, steps, usage}` (bare `--stream=false` prints aligned `key: value` metadata; `--background` on `agent run` disables streaming, and `--jq` disables streaming unless `-o` or `GEMINI_OUTPUT_FORMAT` is set, so omit `-o json` or add `--stream=false` when filtering a full response with `--jq`). Reply text lives under `.steps[]` `model_output` (see `agent status` below) rather than `.candidates[]`. On paginated `list` commands, `--jq` runs per page envelope (`.models[]?.name`, `.agents[]?.id`).

## Input

- `-i` / `--input` attaches media and documents on `generate`, `image`, `video`, `analyze`, `decide`, `transcribe`, and `agent run` (repeatable). Accepts local paths up to ~14 MB (20 MB base64 cap), `files/<id>` URIs, or YouTube URLs (not supported on `transcribe` or `decide`; `decide` also accepts `https://` links to images, audio, video, and PDFs). Upload larger or reused files once with `gemini-api files upload <path> --wait`.
- `-f` / `--file` reads verbatim transcript text on `tts` and prompt text on `music`. **Piped text needs `--stdin`:** when piping plain text into `generate`, `image`, `music`, `video`, or `decide`, pass `--stdin` or piped input gets parsed as a JSON `--body` (`decide` skips reading stdin as JSON when both `-i` and a positional question are passed); `analyze` and `tts` ignore piped stdin unless `--stdin` is set (`agent run` has no `--stdin`, so piped stdin is always JSON `--body`).
- `--body` passes raw Gemini API JSON inline, from `@file.json`, or via `@-` (merges with flags; exits 2 on duplicate keys). Use it for `response_format` schemas, `tools` (`google_search`, `code_execution`, `url_context`, function declarations), `generation_config`, `environment`, or `store` (and `choice`, `score`, or batch `questions` on `decide`).
- **Don't dump `--schema` raw:** it prints ~92 KB of minified JSON and exits before `--jq` runs. Pipe it to `jq`:
  ```sh
  gemini-api generate --schema | jq '."$defs".ModelInteraction.properties | keys'
  ```

## Media, analysis, and transcription

```sh
HERO=$(gemini-api image "Isometric cloud database icon" --aspect-ratio 16:9 --image-size 2K \
  --output-mime-type image/jpeg --out ./hero.jpg)
gemini-api image "Add warm sunset lighting" -i "$HERO" \
  --output-mime-type image/jpeg --out ./hero-sunset.jpg
# Nano Banana 3: pass --background transparent for RGBA cutouts (avoid saying "white"/"checkerboard"),
# omit --background with --output-mime-type image/png --thinking-level high for 3-6 layer splits,
# pass --input-resolution ultra_high for fine text/charts/SKUs (reference multiple -i inputs as "Image 1", "Image 2"),
# and upscale 1K -> 8K in two steps (--task upscale --image-size 2K, then --image-size 8K).

gemini-api tts "Wait... <short pause> did you hear that?" \
  -v Algenib --style "whispered urgently" --out ./cue.wav

VOICE_ID=$(gemini-api voices create --store --jq '.id' -v '{
  "type": "prompted", "display_name": "Documentary Narrator", "language_code": "en-US",
  "prompted": {"input": "Warm, gravelly documentary narrator in his 50s with a calm, measured baritone"}
}')
gemini-api tts "By sunrise, the entire valley had changed." -v "$VOICE_ID" --out ./narration.wav

gemini-api tts "Alice [excited]: Ready to ship? Bob [calm, dry]: Checks are green." \
  --multi-speaker "Alice=Kore,Bob=Puck" --out ./dialogue.wav

gemini-api music "A 60-second solo acoustic piano nocturne in D minor." \
  --body '{"response_format":{"type":"audio","mime_type":"audio/wav"}}' --out ./nocturne.wav

VID_ID=$(gemini-api video "Aerial coastal cliffs at sunrise" -m gemini-omni-1.2-flash --aspect-ratio 16:9 --resolution 1080p --async)
gemini-api video --resume "$VID_ID" --out ./cliffs.mp4

FILE_URI=$(gemini-api files upload ./call.mp4 --wait --output-format json --jq '.name')
gemini-api analyze -i "$FILE_URI" "List action items with owners and timestamps."
gemini-api transcribe -i "$FILE_URI" --format srt --out ./call.srt
gemini-api transcribe -i ./meeting.mp3 --format srt --out ./meeting.srt
```

### TTS and custom voices

`gemini-3.8-flash-tts` (expressive default) and `gemini-3.8-flash-lite-tts` (fast, high-volume) treat `text` strictly as a **verbatim transcript**: putting voice descriptions, prompt prefixes (`"Say excitedly: ..."`, `Style:`, `Director's notes:`), Markdown headings, or `(softly)`/`[whispering]` cues in `text` causes the model to speak them aloud. Separate persona, turn delivery, and inline tags:

- **Voice identity (`-v`, `voices`, `--voice-prompt`):** Put who the speaker is (age, gender, accent, timbre, archetype) in the voice, not in `text` or `--style`.
  - *Prebuilt (prefer first):* pass a studio name (`Kore` firm, `Puck` upbeat, `Charon` informative, `Aoede` breezy, `Fenrir` excitable, `Algenib` gravelly, `Gacrux` mature, `Sulafat` warm, `Enceladus` breathy) or filter the catalog via `gemini-api voices list` (JSON-array flags: `--type '["prebuilt"]'`, `--language-code '["en-US"]'`, `--region-code`, `--gender`, `--pitch`, `--accent`, `--persona`, `--contexts`; string `--search`) and pass `.voices[]?.id` to `-v`.
  - *Custom voice:* reserve for recurring signature speakers (`voices create` has tight daily rate limits on lower tiers and a 200-voice/project cap with 1-year inactivity TTL; fall back to prebuilt catalog voices on `429`/`403`). Create once with `voices create --store --jq '.id' -v '<json>'` (`--jq '.id'` omits the large base64 `sample_audio` WAV preview; add `"base_voice": "Algenib"` inside `"prompted"` with relative edits in `input` to remix on paid tiers; use `--body @voice.json` wrapped as `{"store": true, "voice": ...}` for `replicated` audio) and reuse `-v "$VOICE_ID"` (clean up throwaway voices with `voices delete "$VOICE_ID"`). `tts --voice-prompt "<desc>"` designs, stores (same quota/TTL), and speaks in one step (exclusive with `-v`/`--multi-speaker`; `-o json` returns `voice_id` for reuse or deletion).
- **Turn delivery (`--style`):** Pass short emotion, pace, or acting direction (sets `speech_metadata.style`, e.g. `--style "tense, out of breath"` or `--style "sarcastic, slow"`). Omit for neutral reads; keep persona blocks and immutable traits (age, gender, accent) out of `--style` to avoid voice drift. Supported on `3.8` TTS models only (`tts` has no `--body`).
- **Inline vocal tags (`<...>`):** Only point-in-time pauses and human vocalizations go in `text`, in English angle brackets (e.g. `<short pause>`, `<long pause>`, `<sigh>`, `<breath>`, `<laugh>`, `<chuckle>`, `<cough>`, `<throat-clearing>`, `<gasp>`, `<groan>`, `<grunt>`). Avoid `[brackets]`/`(parens)`, SSML (`<break>`), invented style tags (`<angry voice>`), and non-vocal SFX (`<applause>`, `<thud>`).
- **Two-speaker dialogue (`--multi-speaker`):** Exactly two prebuilt `Speaker=Voice` pairs (mixing custom `voice_<id>` voices can drift or swap speakers; synthesize custom-voice dialogue as separate single-speaker turns). Start every turn with case-sensitive `Speaker:` or `Speaker [style]:` and no leading text; `[style]` works only on `Speaker [style]:` headers (never mid-turn or on single-speaker `tts`).
- **Transcript check:** For batch voiceovers, verify clips with `gemini-api transcribe -i clip.wav --format text --no-speakers --no-timestamps --out ./clip.txt` to catch extra or misread words.

## Managed agents and sandboxes

- `deep-research-preview-04-2026` and `deep-research-max-preview-04-2026`: run with `--background` and poll `agent status`.
- `antigravity-preview-09-2026` (Linux sandbox with Bash, Python, Node, file ops, and web search): pass `"environment": "remote"` (new sandbox), `"environment": "<env_id>"` (existing sandbox), or `"environment": {"type": "remote", ...}` in `--body` (top-level `environment_id` is output-only and exits 2).

**ID boundary:** `agent status`, `agent cancel`, and `agent delete-interaction` take a run ID (`v1_...`). `agent create`, `agent get`, `agent list`, and `agent delete` manage custom agents only (built-in agent IDs are listed in `gemini-api agent run --help` and live `gemini-api models list`, not the offline `gemini-api models` catalog; cap `agent list` and `environments list` with `--page-size 10`).

```sh
RUN_ID=$(gemini-api agent run "Compare WebRTC SFU architectures with primary sources." \
  --agent deep-research-preview-04-2026 --background --jq '.id')
gemini-api agent status "$RUN_ID" --jq '.status'   # queued | in_progress | requires_action | requires_continuation | completed | failed | cancelled | incomplete | budget_exceeded (exits 0)
gemini-api agent status "$RUN_ID" \
  --jq '[.steps[]? | select(.type=="model_output") | .content[]? | select(.type=="text") | .text] | join("")'

ENV_ID=$(gemini-api agent run "Benchmark radix sort vs timsort in Python and write results.csv." \
  --agent antigravity-preview-09-2026 --body '{"environment": "remote"}' --jq '.environment_id')
gemini-api environments files list -e "$ENV_ID" -r
gemini-api environments files download "$ENV_ID" results.csv --out ./results.csv

gemini-api agent create --id code-reviewer --base-agent antigravity-preview-09-2026 \
  --system-instruction "Review diffs for race conditions and auth bugs."
```

## Multi-turn and structured output

Calls store state server-side by default (`store` is true), so multi-turn chains only need `--previous-interaction-id` (`system_instruction`, `tools`, and `generation_config` apply per turn; setting `store` to false disables `previous_interaction_id` and `background`):

```sh
TURN1=$(gemini-api generate "Propose 2 indexing strategies for time-series logs." --jq '.id')
gemini-api generate "Compare them for write-heavy workloads." --previous-interaction-id "$TURN1"
```

Combine `--stdin` with `--body` for schema-constrained JSON output:

```sh
cat build.log | gemini-api generate "Extract unique compiler errors." --stdin --body '{
  "response_format": {
    "type": "text", "mime_type": "application/json",
    "schema": {"type": "object", "properties": {"errors": {"type": "array", "items": {"type": "string"}}}, "required": ["errors"]}
  },
  "store": false
}'
```

Full CLI reference: [aistudio.google.com/docs/cli.md](https://aistudio.google.com/docs/cli.md); docs index: [llms.txt](https://aistudio.google.com/llms.txt).
