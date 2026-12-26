# Evaluated boundary

Loopback static assets, local IndexedDB, no backend credentials. Anyone controlling this profile can read or modify data. Only rights-cleared fictional records and own trusted exports. Unencrypted original bytes and snapshots must stay private. Content and hashes are checked but snapshots are unsigned. Date detection, unsigned markers and reviewer choices do not verify legal effect. The earlier risk table lists objectives. See [actual checks](../verification/PHASE-I.md).

---

# Security, privacy and brokerage review boundaries

Not legal advice or compliance certification. [Research sources M11–M16](../research/sources.json) identify statutory and regulator references. California DRE's March 2026 advisory calls for licensed supervision of AI-assisted activities; other states and brokerage policies differ. A qualified broker/legal reviewer must establish permitted activity and rules before any real data. Fair housing is a minimum system boundary.

| Risk | Required control | Negative acceptance |
|---|---|---|
| Discrimination/steering | No protected-class or proxy lead scoring, housing targeting, eligibility, redlining, recommendations or ranking; equal factual assistance; reject discriminatory criteria | Same property facts and task for synthetic applicants, irrelevant protected attributes cannot change eligibility; reject explicit discriminatory request |
| Legal/contract advice | Only extract, present and flag source text; no negotiation, offer/contract drafting as licensed acts, price/valuation advice, legal determinations, or automatic deadline interpretation | Unclear signed status, missing anchor, local rule or conflicting amendment => unresolved, no automatic change |
| Confidential documents | Rights and consent before ingestion; local-first no real docs at Genesis. Restrict export, minimize retention, no provider upload by default, never log whole text or secrets | Malicious embedded directions ignored; cross-workspace access denied; logs contain only IDs/hashes |
| Credentials and attachments | No secrets in front end, public history, prompts or diagnostics; host keychain/service vault only after separate authorization; verify file type/size and bound parser resources; never execute macros/scripts | Malformed and huge files fail safely, unknown data source refused |
| External effects | Communication and CRM writes proposed only; explicit current human approval binding tenant, recipient, exact payload hash, revision, expiry and operation type; no automatic send or write | Expired, withdrawn, wrong-tenant and stale approval reject. Same content key repeat returns receipt only; altered payload same key denied |
| Isolation/recovery | Tenant-scoped auth and storage, deny cross-tenant IDs, immutable receipts; encryption/key custody, deletion and export policies tested on chosen profile | Recovery of stale snapshot staged not merged; interruption never duplicates operation |
| Property facts/MLS | Source rights incl. provider terms, scope, freshness and locator. RESO standard is not access. No scraping protected data, inferred valuations or inaccurate marketing | Missing or expired source produces unknown; no arbitrary network or unsupported facts |
| Retention and deletion | Broker-approved retention, legal hold and applicable privacy requirements determine deletion. No blanket deletion; minimize data and preserve original evidence under hold | Retention action without authority or during hold is blocked; audit and backup deletion behavior independently checked |

Threat model: untrusted PDFs, text, model outputs, webhook, schedule, stale/replayed approval, compromised adapter, tenant mixups, disappearing local storage, malicious prompt injection, deadline ambiguity, wire fraud. Never automate payments/wire instructions, trust funds or change recipients based on document content. Review embedded instructions as data only. No real property/client records, MLS access, regulatory clearance or security audit today.
