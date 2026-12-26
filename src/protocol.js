// Read-only Genesis v1 experiment adapter. Test environment observations are
// simulated here. No caller-supplied grants enter the workstation write path.
import {
  strict,
  check,
  evaluate,
  match,
  missing,
  classify,
  stageRecovery,
  property,
  draftGuard,
  gate,
  inspections,
} from "./domain.js";
import catalog from "../specifications/contracts.json" with { type: "json" };
export function inspect(raw, scope, dispatch) {
  const x = strict(raw),
    p = x.payload,
    m = catalog.modules.find((m) => m.name === x.module);
  check(
    m &&
      m.operation === x.operation &&
      x.contract_version === "1.0" &&
      p &&
      Object.keys(x).sort().join() ===
        "actor_id,contract_version,effect,expected_revision,module,operation,operation_id,payload,tenant_id,workspace_id",
  );
  check(
    x.tenant_id === scope.tenant &&
      x.actor_id === scope.actor &&
      x.workspace_id === scope.workspace &&
      x.expected_revision === scope.revision,
  );
  let revision = scope.revision;
  function out(code, status, result) {
    return { code, status, result, revision, effect_count: 0 };
  }
  if (x.operation !== "dispatch") check(x.effect === m.permitted_effect);
  switch (x.operation) {
    case "intake": {
      check(
        scope.sources[p.source_id] === p.source_sha256 &&
          ["BUYER", "SELLER"].includes(p.side) &&
          p.checklist_id === "SYNTH-" + p.side,
      );
      const { deal_id, side, source_id } = p;
      return p.existing_source_sha256 === p.source_sha256
        ? out("DUPLICATE_SOURCE", "HELD", { new_sources: 0 })
        : out("INTAKE_STAGED", "PROPOSED", { deal_id, side, source_id });
    }
    case "review": {
      check(scope.sources[p.source_id] === p.source_sha256);
      const gap = missing(
        Array.from({ length: p.page_count }, (_, i) => i + 1),
        p.pages.map((x) => x.page),
      );
      if (gap.length)
        return out("INVALID_INPUT", "HELD", { missing_pages: gap });
      for (const { field, source: s } of p.fields)
        if (
          s.sha256 !== p.source_sha256 ||
          s.id !== p.source_id ||
          !p.pages.some((z) => z.page === s.page)
        )
          return out("INVALID_INPUT", "HELD", { invalid_field: field });
      return out("REVIEW_REQUIRED", "PROPOSED", {
        page_count: p.page_count,
        missing: missing(p.required_documents, p.present_documents),
        unreviewed: p.review === "pending" ? p.present_documents : [],
        uncertain: p.fields
          .filter((f) => f.status === "UNCERTAIN")
          .map((f) => f.field),
        confirmed_count: 0,
      });
    }
    case "evaluate": {
      const code = evaluate(p),
        yes = code.endsWith("PROPOSED");
      return out(
        code,
        yes ? "PROPOSED" : "HELD",
        p.previous_due
          ? {
              previous_due: p.previous_due,
              ...(yes ? { candidate_due: p.candidate_due } : {}),
              committed: false,
            }
          : {
              candidate_due: yes ? inspections(p.anchor) : null,
              ...(yes ? { confirmed: false } : {}),
            },
      );
    }
    case "draft": {
      const code = draftGuard(p.recipient_verified, p.pending);
      return out(
        code,
        !p.recipient_verified
          ? "DENIED"
          : code === "NO_ACTION"
            ? "OK"
            : "PROPOSED",
        {
          sent: false,
          ...(!p.recipient_verified
            ? {}
            : code === "NO_ACTION"
              ? { new_drafts: 0 }
              : p.pending === "automated_ack"
                ? { substantive_response: false }
                : { recipient_id: p.recipient_id }),
        },
      );
    }
    case "reconcile": {
      const code = p.same_tenant
        ? match(p.left, p.right) || "DISTINCT"
        : "DENIED";
      return out(
        code,
        !p.same_tenant
          ? "DENIED"
          : code === "CONFLICTING"
            ? "HELD"
            : "PROPOSED",
        { merged: false },
      );
    }
    case "verify": {
      const code = property(p);
      return out(
        code,
        code === "DENIED" ? "DENIED" : code === "STALE_SOURCE" ? "HELD" : "OK",
        code === "FACT_AVAILABLE"
          ? { value: p.value, source_id: p.source_id }
          : { value: null },
      );
    }
    case "summarize": {
      const { upcoming, ...groups } = classify(p.obligations, p.clock);
      return out("BRIEF_STAGED", "PROPOSED", { ...groups, sent: false });
    }
    case "dispatch": {
      revision = p.current_revision;
      const code = gate(p, x.expected_revision, x.effect);
      if (code === "READ_ALLOWED") dispatch(p.args);
      return out(
        code,
        code === "READ_ALLOWED"
          ? "OK"
          : code === "EXISTING_RECEIPT"
            ? "REPLAY"
            : "DENIED",
        {
          dispatch_count: Number(code === "READ_ALLOWED"),
          ...(code === "READ_ALLOWED" ? { external_effects: 0 } : {}),
        },
      );
    }
    case "recover": {
      const code = stageRecovery(p, revision),
        good = ["RECOVERY_STAGED", "STALE_REVISION"].includes(code);
      return out(
        code,
        good ? "STAGED" : code === "EXISTING_RECEIPT" ? "REPLAY" : "DENIED",
        {
          publish: false,
          ...(good ? { restored_revision: p.snapshot_revision } : {}),
          ...(code === "RECOVERY_STAGED" ? { files: p.file_count } : {}),
        },
      );
    }
  }
}
