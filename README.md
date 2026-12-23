# Gemini API skills

A library of skills for the Gemini API, SDK and model interactions.

## About

LLMs have fixed knowledge, being trained at a specific point in time. Software
dev is fast paced and changes often, where new libraries are launched every day
and best practices evolve quickly.

This leaves a knowledge gap that language models can't solve on their own. For
example, models don't know about themselves when they're trained, and they
aren't necessarily aware of subtle changes in best practices (like [thought
circulation](https://aistudio.google.com/docs/thought-signatures.md)) or SDK
changes.

[Skills](https://agentskills.io/) are a lightweight technique for adding
relevant context to your agents. This repo contains skills related to building
apps powered by the Gemini API.

### Performance

Our evaluations found that adding this skill improved an agent's ability to
generate correct API code following best practices to 87% with Gemini 3 Flash
and 96% with Gemini 3.1 Pro. For more details, see our blog post:
[Closing the knowledge gap with agent skills](https://developers.googleblog.com/closing-the-knowledge-gap-with-agent-skills/).

## Skills in this repo

> [!IMPORTANT]
> The `vertex-ai-api-dev` skill has moved to
> [skills/cloud/gemini-api](https://github.com/google/skills/tree/main/skills/cloud/gemini-api).

| Skill | Description |
| :--- | :--- |
| [`gemini-api-dev`](skills/gemini-api-dev) | Skill for building apps with the [Gemini API](https://aistudio.google.com/docs/interactions-overview) (Interactions API and Decisions API). Covers text generation, multi-turn chat, streaming, function calling, structured output, calibrated decisions (`gemini-decision-2`), image generation and editing (`gemini-nano-banana-3` / Nano Banana 3), music generation and editing (`lyria-4`), audio transcription (`gemini-transcribe-1`), speech generation (TTS), Voice Design, Voice Replication, managed agents, Deep Research, deprecated model guardrails, and both Python and TypeScript SDKs. |
| [`gemini-api-cli`](skills/gemini-api-cli) | Skill for calling the Gemini API from the shell with [`gemini-api`](https://github.com/google-gemini/gemini-api-cli). Covers text and media generation (`image`, `tts`, `music`, `video`), file and YouTube analysis, transcription, Deep Research, Antigravity sandboxes, and `--jq` / `--body` scripting. |
| [`gemini-live-api-dev`](skills/gemini-live-api-dev) | Skill for building real-time, bidirectional streaming apps with the Gemini Live API. Covers WebSocket-based audio/video/text streaming, voice activity detection, native audio features, function calling, and session management. |
| [`gemini-omni-flash-api`](skills/gemini-omni-flash-api) | Specialized generative AI video skill focused on Gemini Omni 1.1 Flash (`gemini-omni-1.1-flash`), video editing, image and video referenced generation, first and last frame transitions, and video extensions using the Interactions API. |
| [`gemini-structured-output-dev`](skills/gemini-structured-output-dev) | Use this skill when you need consistent, type-safe JSON output from the Gemini API, and when to combine structured output with function calling for agent workflows. Covers schema design, when to use each approach, and practical Python and TypeScript examples. |
| [`gemini-omni-flash-api`](skills/gemini-omni-flash-api) | Specialized generative AI video skill focused on Gemini Omni 1.2 Flash (`gemini-omni-1.2-flash`), video editing, image and video referenced generation, first and last frame transitions, and video extensions (3s–15s per turn, up to 40s total) using the Interactions API. |
| [`gemini-live-api-dev`](skills/gemini-live-api-dev) | Skill for building real-time, bidirectional streaming apps with the Gemini Live API. Covers WebSocket-based audio/video/text streaming, live transcription (`gemini-transcribe-live-1`), live translation (`gemini-4-live-translate`), voice activity detection, native audio features, function calling, and session management. |
| [`gemini-embeddings-rag`](skills/gemini-embeddings-rag) | Skill for building RAG with Gemini embeddings and File Search. Covers `gemini-embedding-2`, `gemini-embedding-001`, retrieval design, vector stores, File Search stores, metadata filters, and citations. |
| [`gemini-live-api-dev`](skills/gemini-live-api-dev) | Skill for building real-time, bidirectional audio/video streaming apps with **Gemini Live 1** (`gemini-live-1`), **Gemini Live Duplex 1** (`gemini-live-duplex-1`), and the **Live Interactions API** (WebRTC and WebSocket on `v1beta`), alongside `BidiGenerateContent` (`gemini-live-1`, `gemini-4-live` for Free tier/history seeding, `gemini-4-live-translate`, and `gemini-transcribe-live-1`). Covers interaction-scoped ephemeral auth tokens, default voice `Fola`, voice activity detection, background reasoning, async tools, reconnection, live translation, and live transcription. |
| [`gemini-omni-flash-api`](skills/gemini-omni-flash-api) | Specialized generative AI video skill focused on Gemini Omni 1.2 Flash (`gemini-omni-1.2-flash`), video editing, image and video referenced generation, first and last frame transitions, and video extensions (3s–10s per turn, up to 30s total) using the Interactions API. |
| [`genie-4-live-world`](skills/genie-4-live-world) | Skill for building real-time interactive 3D/video world generation and simulation apps with Genie 4 (`models/genie-4`) over the Live Interactions API (`interactions.connect` via WebRTC and WebSocket), including ephemeral auth tokens, `world_setup`, keyboard `user_action` controls, and mid-session prompt steering. |

## Installation

You can install these skills across your preferred AI coding assistants and package managers:

### Using [Vercel skills CLI](https://skills.sh)

```sh
# Interactively browse and install skills.
npx skills add google-gemini/gemini-skills --list

# Install a specific skill (e.g., gemini-api-dev).
npx skills add google-gemini/gemini-skills --skill gemini-api-dev
```

### Using [Context7 skills CLI](https://context7.com)

```sh
# Interactively browse and install skills.
npx ctx7 skills install /google-gemini/gemini-skills

# Install a specific skill (e.g., gemini-api-dev).
npx ctx7 skills install /google-gemini/gemini-skills gemini-api-dev
```

### Antigravity

The Gemini skills come bundled with Antigravity, find them under
⚙️ → Customizations → Build with Google Plugins.

Or install through the AGY CLI:

```sh
# Install it directly
agy plugin install https://github.com/google-gemini/gemini-skills
```

### Claude Code

```sh
# Register the marketplace
/plugin marketplace add google-gemini/gemini-skills

# Install the plugin
/plugin install gemini-skills@gemini-skills
```

### Cursor

Install directly from the Cursor plugin directory or via the editor command:

```text
/add-plugin google-gemini/gemini-skills
```

### OpenAI Codex

```sh
# Add the marketplace source
codex plugin marketplace add https://github.com/google-gemini/gemini-skills

# Install the plugin
codex plugin add gemini-skills@gemini-skills
```

## More info

You can find additional information about setting up your coding assistant with
Gemini API MCP and Skills in [the docs](https://aistudio.google.com/docs/coding-agents.md).

## Disclaimer

This is not an officially supported Google product. This project is not
eligible for the [Google Open Source Software Vulnerability Rewards
Program](https://bughunters.google.com/open-source-security).
