# Parallel Scaffolding Plan (Search · Research Tasks · FindAll)

## Required Reading
- Reference docs (to be ported into package AGENTS):
  - `_reference/parallel-sse.md`
  - `_reference/parallel-sse-api.md`
  - `_reference/parallel-search.md`
  - `_reference/parallel-findall.md`
  - `_reference/trigger-stream.md`
  - `_reference/trigger-frontend-stream.md`
  - `_reference/trigger-wait-tokens.md`
- Current implementation (for context; we will replace it):
  - `packages/trigger/parallel/src/research-task.ts`
  - `packages/trigger/parallel/src/findall-task.ts`
  - `packages/trigger/parallel/src/search-task.ts`
  - `packages/trigger/parallel/src/events.ts`
  - `packages/trigger/parallel/src/constants.ts`
- Demo API + UI (end-to-end flows):
  - `apps/parallel-demo/src/app/api/parallel/tasks/route.ts`
  - `apps/parallel-demo/src/app/api/parallel/search/route.ts`
  - `apps/parallel-demo/src/app/api/parallel/findall/route.ts`
  - `apps/parallel-demo/src/app/api/parallel/findall/spec/route.ts`
  - `apps/parallel-demo/src/components/parallel/research-dashboard.tsx`
  - `apps/parallel-demo/src/components/parallel/findall-dashboard.tsx`
  - `apps/parallel-demo/src/components/parallel/search-dashboard.tsx`
- InstantDB schema:
  - `packages/instantdb/src/instant.schema.ts`
- Trigger usage patterns:
  - `packages/trigger/CLAUDE.md`
  - `apps/trigger-runner/src/tasks/index.ts`
- AI package doc style to mirror:
  - `packages/ai/CLAUDE.md`
  - `packages/ai/ai-sdk-utils/CLAUDE.md`
  - `packages/ai/ai-sdk-trigger/CLAUDE.md`
  - `packages/ai/ai-sdk-instantdb/CLAUDE.md`

Purpose
- Replace the legacy recipes with a cohesive, opinionated-but-flexible set of packages and patterns for Parallel that make the default implementations trivial, while keeping all plumbing explicit and easy to customize.
- Keep long-running work inside Trigger.dev with first-class streaming and resumption, and persist state in InstantDB so UIs update reactively.

Scope
- Packages (new + existing) and their public surfaces
- Data modeling patterns in InstantDB (domain-first; tasks are activity, not storage)
- Trigger task lifecycles (streaming and webhook/wait-token modes)
- Frontend hooks and UI patterns (streaming, abort handling, error surfaces)
- Migration path off the legacy `packages/connectors/parallel-recipes` (now replaced by `packages/parallel/*`)

Outcomes
- A developer can wire default Search, Research, and FindAll in minutes.
- They can also build custom task shapes, outputs, and UIs without fighting hidden adapters or magic writes.

---

## Package Layout (Standardized Names)

We’ll split responsibilities into small, focused packages under a `packages/parallel/*` group. Keep Trigger task definitions in a dedicated Parallel Trigger package (still under `packages/parallel/*`).

1) `@repo/parallel-core` (new)
- What: SDK helpers, constants, Zod schemas, and low-level utilities.
- Why: Centralize event schemas, beta header constants, client creation, and shared helpers used by both tasks and UI.
- Export surface:
  - Constants: `BETA_HEADERS`, `WEBHOOK_BETA`, `EVENTS_BETA`, `PARALLEL_STREAM_PREFIX`, `createParallelStreamKey(id)`
  - Client: `createParallelClient({ apiKey, ... })`
  - Events: `parallelRunStatusSchema`, `parallelTaskEventSchema`, `parallelStreamEnvelopeSchema`, types for event payloads
  - Utils: `dedupeCitations(output)`, `normalizeCitations(raw)`, `isAbortError(e)`, small guards
  - Beta headers: helpers set the correct `parallel-beta` automatically per mode (streams vs webhook); you can override if needed.

2) `@repo/parallel-trigger` (fresh implementation; replace current `@repo/parallel-trigger`)
- What: Helper-first orchestration utilities to wire Parallel into Trigger runs. Minimal/no example tasks in code; we export building blocks so apps compose their own tasks explicitly.
- Why: Keep behavior transparent and customizable. No hidden DB writes. Types and validators live here (or in core) to make UI building easy.
- Export surface (helpers, not pre-baked tasks):
  - Run orchestration (helpers apply required beta headers; you don’t need to set them manually)
    - `startTaskRun({ client, input, processor, betas?, enableEvents? })` → `{ runId }`
    - `streamTaskRunEvents({ client, runId, betas? })` → `AsyncIterable<TaskRunEventsResponse>`
    - `fetchTaskRunResult({ client, runId, betas? })` → `BetaTaskRunResult`
    - `bridgeEventsToTrigger({ streamKey, source })` → forwards envelopes into Trigger metadata
  - Webhook/wait-token utilities
    - `createWaitWebhook({ timeout })` → `{ tokenId, url }`
    - `awaitWaitToken(tokenId)`
  - Types & validators (pulled up for UI/server sharing)
    - `parallelTaskInputSchema` (text|person union with `processor`, `inputContext`)
    - `personOutputSchema`, `textOutputSchema`, `citationSchema`
    - `searchRequestSchema`, `searchResultSchema`
    - `findAllSpecSchema`, `findAllEntitySchema`, `findAllRunSchema`
    - `parallelTaskEventSchema`, `parallelRunStatusSchema`, `parallelStreamEnvelopeSchema`
  - Small utils
    - `isAbortError(e)`, `dedupeCitations(output)`, `collectSourceSamples(events)`
    - `createParallelStreamKey(taskId)` (from core)
  - Optional composition (opt-in convenience, still explicit)
    - `composeResearchRunner({ buildRunInput, buildTaskSpec, onProjectResult })` → returns an async function that yields `{ tx: TransactionChunk[] }` without committing; caller applies.

  - Pre‑made tasks (opt-in, production‑usable)
    - We also export ready‑to‑use Trigger tasks that prioritize clarity over magic. They manage activity tables and streaming/webhook bridging out of the box and expose a typed hook to project results into your domain. They never write domain rows unless you provide a `project` callback.
    - `taskRunStreaming` and `taskRunWebhook` → accept `activityAdapter` (for status writes) and optional `project(result, ctx)` that returns tx chunks to commit. Typed input via `parallelTaskInputSchema`.
    - `searchTask` → accepts `activityAdapter`, returns normalized search results; optional `project(results)`.
    - `findAllTask` → accepts `activityAdapter`; internally calls ingest → run → poll; optional `project(entities, spec, finalRun)`.
    - All pre‑made tasks accept `{ commitActivity?: boolean }` (default true). Domain writes are always caller‑controlled via `project`.

3) `@repo/parallel-instantdb` (new)
- What: Explicit transaction builders for each workflow. No auto-commit; you call `adminDb.transact()` yourself.
- Why: Encourage clarity over magic. Make writing the right rows easy but opt-in.
- Export surface:
  - Task status tx: `tx.setTaskPending(id, patch?)`, `tx.setTaskRunning(id, { runId, deliveryMode? })`, `tx.setTaskCompleted(id, patch?)`, `tx.setTaskErrored(id, message)`, `tx.setTaskCancelled(id, patch?)`
  - Research result tx: `tx.clearResearchOutputs(taskId)`, `tx.insertTextOutput(taskId, content)`, `tx.insertPeople(taskId, people[])`, `tx.insertCitations(taskId, citations[])`
  - Search result tx: `tx.clearSearchResults(searchId)`, `tx.insertSearchResults(searchId, results[])`
  - FindAll result tx: `tx.clearFindAllResults(taskId)`, `tx.insertFindAllEntities(taskId, entities[])` (expands constraints/enrichments)
  - Domain projection hooks: light-weight mappers that transform Parallel outputs → your domain tables (see Data Modeling) and return tx chunks, e.g., `project.peopleToFounders({ taskId, rows })`, `project.entitiesToCompanies({ taskId, entities, spec })`
  - Types for the tx chunks; small utils: `ensureDefined`, `requireTx`, `omitUndefined` (consistent with existing style)
  - Schema fragments: export InstantDB `entities`/`links` snippets for activity tables (`parallelTasks`, `parallelCitations`, `parallelSearches` + `parallelSearchResults`, `parallelFindAll*`) to make copying into `instant.schema.ts` trivial.

4) `@repo/parallel-react` (new)
- What: Client hooks + helpers for rendering streaming events and handling abort/error ergonomically.
- Why: Make the UI patterns reusable without forcing a specific component library.
- Export surface:
  - `useParallelRunStream({ runId, streamKey, enabled, accessToken? })` → wraps `useRealtimeRunWithStreams`, filters/validates envelopes, hides AbortErrors, exposes `{ events, sourcesSample, error, run }`
  - `useParallelStreamEvents(streams, streamKey)` → parse/clean to typed `ParallelTaskEvent[]`
  - Utilities for console noise suppression on aborted streams (opt-in)

Notes
- The default tasks in `@repo/parallel-trigger` are canonical examples. The other packages supply helpers used by those tasks and your custom implementations.
- The legacy `@repo/connectors/parallel-recipes` has been superseded by the `@repo/parallel-*` packages; assume it’s deprecated and do not build on it.

Top-level Docs in `packages/parallel`
- Create `packages/parallel/CLAUDE.md` with a symlinked `AGENTS.md` capturing:
  - When to use Search vs Research Tasks vs FindAll.
  - Processors overview (lite/base/core/pro/ultra*), typical runtime, and cost notes.
  - Streaming SSE vs Webhook+WaitToken tradeoffs and when to choose each.
  - Reminder: InstantDB is a client-first sync engine—great as a state manager for statuses and live updates.
  - Pointers to each subpackage’s AGENTS with export surfaces and examples.
  - FindAll spec authoring rules (no DB persistence required): column types, description guidance, constraints vs enrichments, keeping schemas flat, optional `additionalProperties: false` guidance.

---

## Data Modeling (InstantDB)

Mindset
- Treat Parallel task tables as activity monitors for UI responsiveness (status, run IDs, mode).
- Persist actual data in domain tables (founders, companies, webpages, etc.), with backlinks for provenance.
- Always pair a domain-specific task table with a citations table (or citation links) for transparency.
- InstantDB has no foreign keys; all relations are Links. All examples must explicitly call `.link()` to associate rows.

General Entities (examples)
- Trajectories/messages/parts: unchanged, for AI SDK workflows.
- Parallel tasks (domain-specific):
  - Example: `startupParallelTasks` (combines founder/company research runs for a startup workflow) with columns `{ createdAt, updatedAt, status, objective, processor, taskType, activeRunId, lastRunId, parallelRunId, deliveryMode, errorMessage, waitTokenId, inputContext }`.
  - If you have multiple domains, keep 1–3 task tables max, grouped by query needs. Avoid many tiny task tables.

Domain Entities
- Founders: `founders { fullName, firstName?, lastName?, title?, companyId?, location?, linkedinUrl?, websiteUrl?, notes? }`
- Companies: `companies { name, websiteUrl?, description?, industry?, ... }`
- Webpages (optional shared cache for search results): `webpages { url unique, title?, excerpts?, lastSeenAt }`
- Citations: `citations { url indexed, title?, excerpt?, field? }`

Links
- Citations → Task: `citation_parallelTask`
- Task → Domain: `startupTask_founders`, `startupTask_companies`
- Search: `webSearches` activity table, `webSearch_results` link to `webpages` (dedupe via unique URL)
Note: For now, citations link to the Parallel task; the task links to the domain entity. You can add a second link from citations → domain later if your queries benefit from it.

FindAll Patterns
- Spec-in-code (default): Do not require persisting specs. Document clear authoring rules (columns with type: `constraint|enrichment`, concise descriptions). Tasks accept a spec input directly or import a preset constant.
- Optional persisted specs (advanced): For teams that want reusable presets, add a `findAllSpecs` table and link tasks → specs. This is opt-in and documented, not enforced.
- NLP/variable: When output shape is not fixed, store raw JSON payloads and config separately; optionally materialize into domain tables later.

Indexes & Status Lifecycle
- Index by `status`, `activeRunId`, `lastRunId`, `parallelRunId` for quick resume/monitoring.
- Standard transitions: `pending → running → completed | error | cancelled`. Always set `activeRunId` on start, clear on terminal states, and record `lastRunId`.

What Changes vs Current Schema
- Today: generic `parallelTasks`, `parallelTextOutputs`, `parallelStructuredOutputs`, and `parallelCitations` hold both activity and data.
- Proposed: keep task activity tables but project data into domain tables (e.g., `founders`, `companies`), with backlinks to the originating task and shared `citations`. Continue to keep specialized activity tables for Search and FindAll, but store re-usable data in domain entities (`webpages` or domain-specific results), not in `parallel*` tables.

---

## Trigger Lifecycles & Streaming

Two execution modes for Research tasks
1) Streaming SSE
  - Start run with `enable_events: true`. Our helpers apply the required `events-sse-*` beta automatically.
  - Forward task events to Trigger metadata via `bridgeEventsToTrigger(stream)` using `createParallelStreamKey(taskId)`.
  - UI subscribes using `useRealtimeRunWithStreams` (via `@repo/parallel-react` wrapper).
  - Persist terminal result via `client.beta.taskRun.result(runId)` in the task and project into domain tables.

2) Webhook + Wait Token (no live stream)
  - Start run with `webhook: { url: waitToken.url }`. `startParallelTaskRun` fills in the required `['task_run.status']` event type and adds webhook/events betas automatically.
  - Resolve wait token in the task; fetch final result; persist and project.
  - UI updates via InstantDB sync only.

Lifecycle hooks
- Standardize `onCancel`, `onFailure`, `onSuccess` hooks (implemented in research). Extract shared helpers that return tx chunks (so app code can review/modify before commit). Prefer helpers over hidden behavior.
- Ensure aborted SSE is treated as non-fatal (silence console noise and filter in `useParallelRunStream`).

Search
- Non-streaming. Persist the `webSearches` activity row, then clear + insert results and link to `webpages` (or a domain-specific table).

FindAll
- Prefer a spec-locked path (documented in-code spec) when you want deterministic fields and fast joins. You may optionally persist named specs if your app benefits from presets.
- For natural language ingestion, store the spec/result JSON and a projection to domain rows when possible.

---

## Frontend Patterns

Hooks
- `useParallelRunStream({ runId, streamKey, enabled, accessToken? })` wraps Trigger’s `useRealtimeRunWithStreams`, returns typed events and a small sources sample from progress stats.
- Handle AbortError quietly (patch console noise) while still surfacing real errors.

UI
- Show a compact live “activity” feed based on `task_run.state` / `task_run.progress_*` events.
- For streaming mode, show sources from progress samples; for webhook mode, render a note that updates appear post-completion.
- Persisted results render from domain tables; InstantDB sync keeps them live.

---

## Migration Plan (remove legacy connectors and references)

Phase 1 — Extract core
- Move `createParallelClient`, beta constants, types, and schemas into `@repo/parallel-core`.
- Re-export current event schemas/constants in `@repo/parallel-trigger` from `parallel-core`.

Phase 2 — TX builders
- Lift the InstantDB transaction logic from tasks into `@repo/parallel-instantdb` as explicit tx builders (no auto-commit). Replace task internals to call builders + `adminDb.transact()`.

Phase 3 — React hooks
- Wrap `useRealtimeRunWithStreams` into `@repo/parallel-react` and refactor the demo to use it (keeps behavior identical, simplifies future apps).

Phase 4 — Domain projection
- Introduce domain tables (e.g., `founders`, `companies`, `webpages`). Add small projection functions in `@repo/parallel-instantdb/project/*` used by tasks.

Phase 5 — Remove legacy
- Delete (now complete) `packages/connectors/parallel-recipes` and `_reference/*` after we port necessary content into the new packages’ AGENTS docs (processors, SSE semantics, webhook betas, findall spec rules, cost/time guidance).

Package Rename (mechanics)
- Change package name to `@repo/parallel-trigger` and move folder to `packages/parallel/trigger`.
- Update imports across apps and packages: `@repo/parallel-trigger` → `@repo/parallel-trigger`.
- Keep versions private and workspace:*.

---

## Developer Workflow (Happy Path)

Search
1) Create a `webSearches` row (pending) and trigger `parallelSearchTask`.
2) Task marks running, calls `client.beta.search()`, persists results via tx builders, completes.
3) UI renders activity + results from InstantDB.

Research
1) Create a domain task row (pending). Trigger `parallelResearchTask` (streaming) or `parallelResearchWaitTask` (webhook).
2) For streaming: forward events to `createParallelStreamKey(taskId)`; UI attaches with `useParallelRunStream`.
3) On completion: fetch result, project into domain tables + citations, mark completed.

FindAll
1) Create `findAll{Domain}Tasks` row (pending). Pass a spec object directly (documented rules) or import a preset constant. No DB persistence required for specs by default.
2) Start run (ingest → run) and poll internally in the task. Persist snapshots to the task, project final entities into domain tables. Optionally adopt webhook if/when Parallel exposes a webhook surface for FindAll.

---

## Patterns and Best Practices

Explicit over implicit
- Helpers build tx chunks; your task calls `adminDb.transact()` explicitly. No hidden writes.

Idempotence
- Use stable IDs and `update(..., { upsert: true })` for seeds. Clear-and-insert with IDs generated server-side when appropriate.

Resumption
- Store `activeRunId` and expose a stable stream key. Clients reattach seamlessly.

Evidence
- Always persist citations. For domain rows, either link to the task’s citations or copy the subset relevant to each record.

Spec evolution
- Prefer spec tables for FindAll presets; keep natural language runs JSON-backed when outputs aren’t fixed.

Telemetry & Errors
- Use Trigger logger for lifecycle errors. Treat AbortError as non-fatal noise for streams.

---

## What We’ll Build Next (PRs to follow)

- Types & Validators (for UI typing)
- Source of truth: `@repo/parallel-core` exports Zod schemas and TypeScript types for events, outputs, and errors. `@repo/parallel-trigger` re-exports them for convenience; `@repo/parallel-react` consumes them.
- Events
  - `parallelRunStatusSchema` → `ParallelRunStatus`
  - `parallelTaskEventSchema` → `ParallelTaskEvent` (union: state, progress_stats, progress_msg.*, error)
  - `parallelStreamEnvelopeSchema` → `ParallelStreamEnvelope`
- Research outputs
  - `textOutputSchema`, `personOutputSchema`, `citationSchema`
- Search
  - `searchRequestSchema`, `searchResultSchema` (normalized: url, title?, excerpts[])
- FindAll
  - `findAllSpecSchema` (columns: { name, description, type: 'constraint'|'enrichment' })
  - `findAllEntitySchema`, `findAllRunSchema`
- Errors
  - `parallelErrorSchema` for event `error` payloads (`{ ref_id, message, detail? }`)
- Usage pattern (frontend)
  - Parse streamed chunks with `parallelStreamEnvelopeSchema.safeParse(chunk)` and then narrow `event` via `parallelTaskEventSchema`. All objects are fully typed end-to-end.
- parallel-core: constants, client, schemas (ported from current tasks and references)
- parallel-instantdb: explicit tx builders and domain projections; refactor tasks to use these
- parallel-react: `useParallelRunStream` and helpers; refactor demo
- Schema examples/snippets for `founders`, `companies`, `webpages`, and domain task tables (with explicit `.link()` calls)
- Docs: AGENTS.md for each package, modeled after AI packages (export surface, usage, plumbing). A root `packages/parallel/CLAUDE.md` with when-to-use guidance, processors, runtimes/costs, and streaming vs webhook.

---

## References (in this repo)
- Current tasks and event schemas: `packages/trigger/parallel/*`
- InstantDB schema (today): `packages/instantdb/src/instant.schema.ts`
- Demo API + UI: `apps/parallel-demo/src/app/api/parallel/*` and `apps/parallel-demo/src/components/parallel/*`
- Trigger realtime streaming guides: `_reference/trigger-stream.md`, `_reference/trigger-frontend-stream.md`, `_reference/trigger-wait-tokens.md`
- Parallel SSE and API docs (summarized): `_reference/parallel-sse.md`, `_reference/parallel-sse-api.md`, `_reference/parallel-search.md`, `_reference/parallel-findall.md`
