# UCS Unified Workspace v1.0 — SEO / AEO / GEO Strategy Module
Status: Draft integration design
Date: 2026-12-17
Control branch: feature/base44-github-integration
Development branch: feature/ucs-unified-workspace-v1

## Purpose
Integrate the SEO vs AEO vs GEO strategy model into the Unified Workspace architecture. The strategy module is a planning and measurement domain managed by the Central Orchestrator; it does not change the source-of-truth boundaries of App A, App B, GitHub, or external providers.

## Strategy lanes
- SEO: organic search discoverability, keyword and intent research, technical SEO, content quality, internal links, and search performance.
- AEO: answer-oriented content, question mapping, concise answer blocks, FAQ content, structured data, and search/answer intent.
- GEO: entity consistency, brand authority, trustworthy source coverage, AI-friendly content, and visibility across AI answer platforms.

These are planning categories, not promises that a search engine or AI platform will index, rank, cite, or recommend content.

## Orchestration
A user objective is converted into proposed work items across one or more lanes. Every work item carries task_id, correlation_id, requirement IDs, acceptance criteria, owner/agent, priority, status, source-of-truth declaration, and evidence requirements. Plan generation is advisory until a human reviews and approves dispatch.

## Measurement model
- SEO: indexed/crawlable pages, technical health, qualified organic sessions, query coverage, and conversions where analytics access is authorized.
- AEO: question coverage, answer completeness, FAQ/structured-data validity, and eligible answer-feature visibility where measurable.
- GEO: entity consistency, source quality, brand mention/citation observations, and platform-specific visibility samples with date and query context.

No metric is inferred without a source, measurement window, and collection method. AI visibility measurements are observations, not guaranteed attribution.

## Governance
- Default mode is read-only research and draft recommendations.
- Publishing, website changes, paid campaigns, account access changes, outbound messages, and other external writes require explicit approval.
- Provider scopes are requested only for the specific capability needed and verified after user consent.
- No API credentials or tokens are stored in entity records or browser code.

## Traceability
- UCS-SEO-01: technical/search baseline and query coverage.
- UCS-AEO-01: question mapping and answer content quality.
- UCS-GEO-01: entity consistency and evidence-backed authority.
- UCS-APR-01: human approval before external side effects.
- UCS-EVID-01: evidence references include collection time, method, source, and SHA-256 where an artifact exists.
- UCS-METRIC-01: each metric includes definition, source, window, and limitations.

## Current implementation boundary
The first UI milestone is a non-persistent prototype. Its sample tasks and connector labels are illustrative. Durable entities, signed App A/App B bridge, HMAC verification, outbox, retries, and live provider integrations remain subsequent implementation work. No real synchronization or external action is claimed by the prototype.