# Proposed architecture · reuse before reinvention

```text
Human / licensed reviewer
    | graphical DealDesk + draft conversation / optional voice
    v
Trusted intent boundary -> schema + role + tenant + expected revision
    | registered typed request  (never model-owned credentials)
    v
CognitionForge candidate executive -> capability registry (allowlisted)
    | dependency DAG, bounded resources; deterministic modules
    v
Transaction / evidence workspace -> local journal + immutable source hashes
    | review proposals, approved local transitions, receipt (same revision CAS)
    +-> optional model provider (read-only bounded context; off by default)
    +-> pending-reply/clock scheduler (approved read and draft only)
    +-> adapters (explicit consent, separate credentials, dry-run before commit)
    +-> verification / EIL intervention register / recovery
```

A model interprets intent and proposes structured values, never constructs the authoritative graph, decides dates, approves a record, classifies housing leads, generates unbounded tools or makes commitments. UI and agent share one application-owned state; outputs include source/revision/uncertainty. The deterministic path can index supplied forms or manual values, compute explicitly confirmed fictional rules, show gaps and draft updates without a model. Anything uncertain is held for licensed review. The broker supplies current rules; engine does not interpret legal obligations.

## Execution profiles (all proposed)
| Profile | Advantages | Proof owed / limits |
|---|---|---|
| Local browser | Stable origin, manual workflows, optional local inference worker, IndexedDB/OPFS candidate; no provider upload | Browser APIs feature-detect; encrypted, scoped workspace and export; first-load assets separate from offline; physical mobile, eviction/recovery and key lifecycle untested |
| Hybrid | Same UI, narrow authenticated API to customer-hosted OCR/scheduler or approved integrations | Host process restrictions; per-tenant API authorization, key storage, revocation, replay, no arbitrary shell; no private gateway access by default |
| Dedicated hosted | Durable queue, tenant isolation, licensed business collaboration | Separate build and approval, security/privacy audit, region/retention, backup/drill, logging and incident response; new operating expense |
 
Recommendation: start browser/no-model with a local synthetic workspace; only later consider isolated hybrid or hosted adapters based on verified needs. Browser closure/OS suspension makes background timing unreliable: render due/overdue after reopen; hosted dispatch must be separately qualified. VoiceForge public host and TerminalForge are optional future bridges, not requirements or authorization. Pi root agent-core and streaming adapter may be candidates; terminal CLI, Node/SQLite and host-specific imports are deferred. See [DEPENDENCIES](../DEPENDENCIES.md). Model/language independence means versioned serialized contracts can be implemented by alternative engines, not that every package is automatically portable.

## State and authority
Tenant -> workspace -> deal -> immutable source version -> extraction candidate -> human-reviewed fields -> proposed obligations -> confirmed schedule -> read-only worklist -> draft/approval request -> future authorized adapter. Contacts are scoped records, never ranked or autoselected by protected traits. Store stale proposal separately; app state only changes with CAS, valid current approval, explicit effect scope and receipt. Approved facts never get overwritten by a later draft or recovery without resolution. A scheduler captures a user-supplied clock, dedups an occurrence, queues only allowed action, and makes failure and missed runs visible.
