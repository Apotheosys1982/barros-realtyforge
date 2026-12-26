# Phase I implementation

[evaluation.json](evaluation.json) maps the nine modules to exercised surfaces. src/protocol.js is the synthetic experiment boundary. It cannot authorize writes. Operational local intents in src/workspace.js have their own strict envelope, approval and receipt path. The v1 wire format has no production endpoint. See [architecture](../docs/ARCHITECTURE.md).

---

# Domain contracts v1.0 · research specification

The [machine contract catalog](contracts.json), [command schema](command.schema.json), [response schema](response.schema.json) and [fixture schema](../experiments/fixtures.schema.json) define the initial protocol. All are proposed. The executable implementation must be separately authorized and qualify each contract on fresh input. No engine exists here.

## Common envelope
Every command has contract_version, module, operation, operation_id/idempotency key, tenant_id, workspace_id, actor_id, expected_revision, effect, payload and optional approval_digest. The application looks up authenticated actor and grants outside request; identity strings and a digest are not credentials. Request JSON must be valid UTF-8, size-limited, reject duplicate raw keys before parser normalization and reject unknown fields. Compute canonical intent digest (sorted keys, UTF-8 JSON, no floating-point amount or ambiguous dates; exact source bytes hash separately). Validate typed module payload, source hashes, current revision and scope before side effects. Approval binds actor, scope, exact digest, revision, target and expiry; must still be valid at commit. A caller cannot mint permission. Errors return stable code, current revision if authorized, evidence refs and receipt; never echo sensitive data. Model-unavailable is not failure for core use. No external effects implemented/authorized at Genesis.

## Source evidence model
Source ID, SHA-256 (lowercase hex 64 chars), length, media type, source type, received timestamp, authorization and retention label. Preserve page count/order; each extracted field stores evidence ID, 1-based page, source locator (text span or bounding box), extraction method, value, status and reviewer. Distinguish VERIFIED, PROPOSED, MISSING, UNCERTAIN, CONFLICTING, STALE, UNSUPPORTED, DENIED. Neither model confidence nor document presence implies verification. Any source change invalidates dependent derived proposals until review. Broker rules are versioned and human-approved; no legal interpretation. No unverified date arithmetic; use ISO date and IANA timezone, explicit clock/calendar and exactly specified offset. Never infer the year or signature authority.

## State machine
Workspace: EMPTY -> OPEN -> REVIEW_PENDING -> APPROVED_LOCAL -> ARCHIVED, with RECOVERY_STAGED and CONFLICT from any recoverable state. Deal: DRAFT -> INTAKE_REVIEW -> ACTIVE -> CLOSE_REVIEW -> ARCHIVED (each human-approved; closed vs canceled independent fact). Evidence: REGISTERED -> EXTRACTED_PROPOSAL -> REVIEW_PENDING -> CONFIRMED or REJECTED/UNCERTAIN; approved amendments create new revision, never mutate historical source. Obligations: MISSING_ANCHOR -> PROPOSED -> CONFIRMED -> DUE/OVERDUE -> COMPLETED or WAIVED (reviewer only). Correspondence: DRAFT -> REVIEW_PENDING -> APPROVED_FOR_SPECIFIC_EFFECT -> later SENT/FAILED only under independently scoped permission. Denied or stale leaves approved state untouched. Model off still yields manual input/review, deterministic schedule, missing-document list and status draft.

## Effects
READ, PROPOSE_LOCAL, COMMIT_LOCAL and EXTERNAL are distinct. Authorization requires authenticated scope and applicable review regardless of tool call source. Initial future implementation is READ/PROPOSE_LOCAL and separately reviewed COMMIT_LOCAL only. EXTERNAL (CRM write, email/send, calendar write, MLS or vendor change, public deployment) prohibited until new authority and applicable qualification. On retry, same operation ID and intent digest returns historical receipt without a second mutation; different digest rejects. A transaction uses compare-and-swap and atomic receipt; ambiguity goes to reconciliation, never silently retries. Recovery stages stale data and preserves current confirmed revision. See [security](../docs/SECURITY-AND-COMPLIANCE.md).

## Module semantics
The catalog maps operations, required inputs, outputs, allowed effect and errors. Each operation has additional required field validation and authorization beyond the generic envelope. No unrestricted shell, URL or arbitrary model tools. JSON Schema checks structure only; tests must exercise behavior and negative controls on a fresh implementation.
