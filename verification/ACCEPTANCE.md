# Evaluation results

[Phase I](PHASE-I.md) reports the current gates. Genesis criteria below remain the historical preregistration. Check hashes against the revision stated in runtime-inventory.json.

---

# Qualification gates

| Gate | Required evidence | Current scope |
|---|---|---|
| G0a | Recovered identity, inventory, internal links, schemas, skill flags, source register, data scan, badges, negative validation | Documentation-only validation |
| G0b | Fresh anonymous clone and exact bytes, immutable commits, receipt, independent review | Publication verification distinct from independent acceptance |
| G1 | Deterministic no-model product baseline with fresh fixtures and negative authorization cases | Not run |
| G2 | Separate unseen native/scan/mixed/blank pages, user approval and signed-vs-unsigned conflict; original digest and source locator | Not run |
| G3 | Candidate adapter rights, scope and explicit cross-project test; fresh cost measurement and comparison | Not run |
| G4 | Workspace, tenant boundary, permission expiry, retry/restore, scheduled missed occurrences, physical phone and offline distinctions | Not run |
| G5 | Isolated optional inference, CRM/MLS/email/host integrations, independently qualified security, human acceptance | Deferred; never infer authorization |

Mandatory later hard negatives: unknown tool, tenant mismatch, raw duplicate key, stale revision, same operation different digest, revoked approval, unknown/ambiguous date, missing page, wrongly cited page, malicious document prompt, unlicensed source, discrimination, denied external attempt, missing snapshot hash. No effect in denied cases; compare actual pre/post bytes and receipts. Tests must measure fresh execution rather than replay historical model outputs alone. No evidence substitution; preserve initial failure and later correction with timestamps.
