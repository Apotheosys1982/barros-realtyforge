// Pure operations shared by workstation, executive and v1 synthetic protocol.
export const zone = "America/Los_Angeles";
export const today = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: zone });
export const add = (s, n) =>
  new Date(Date.parse(s + "T12:00Z") + 86400000 * n).toISOString().slice(0, 10);
export const valid = (s) =>
  typeof s === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) &&
  add(s, 0) === s;
export const check = (ok, msg = "Invalid input") => {
  if (!ok) throw Error(msg);
};
export const uid = () => crypto.randomUUID();
export const sha = async (x) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        typeof x === "string" ? new TextEncoder().encode(x) : x,
      ),
    ),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
export const canonical = (obj) =>
  JSON.stringify(obj, (_, x) =>
    x && typeof x === "object" && !Array.isArray(x)
      ? Object.fromEntries(
          Object.keys(x)
            .sort()
            .map((k) => [k, x[k]]),
        )
      : x,
  );
// Scan quoted keys before JSON.parse collapses them, including escaped aliases.
export function strict(raw, max = 65536) {
  check(typeof raw === "string" && raw.length <= max);
  const stack = [];
  for (let cursor = 0; cursor < raw.length; cursor++) {
    const t = raw[cursor];
    if (t === "{" || t === "[") {
      check(stack.length < 48);
      stack.push(new Set());
    } else if (t === "}" || t === "]") stack.pop();
    else if (t === '"') {
      const start = cursor;
      while (++cursor < raw.length && raw[cursor] !== '"')
        if (raw[cursor] === "\\") cursor++;
      let j = cursor + 1;
      while (j < raw.length && /\s/.test(raw[j])) j++;
      if (raw[j] !== ":") continue;
      const k = JSON.parse(raw.slice(start, cursor + 1)),
        keys = stack.at(-1);
      check(
        keys &&
          !keys.has(k) &&
          !["__proto__", "constructor", "prototype"].includes(k),
        "Duplicate or reserved key",
      );
      keys.add(k);
    }
  }
  return JSON.parse(raw);
}
export const missing = (required, present) =>
  required.filter((x) => !present.includes(x));
export const inspections = (date) => (valid(date) ? add(date, 10) : null);
export function match(a, b) {
  const same =
    a.email && a.email.trim().toLowerCase() === b.email.trim().toLowerCase();
  return same
    ? a.name.trim().toLowerCase() === b.name.trim().toLowerCase()
      ? "MATCH_CANDIDATE"
      : "CONFLICTING"
    : null;
}
export function classify(list, clock) {
  const r = {
    overdue: [],
    due: [],
    unresolved: [],
    completed_excluded: [],
    upcoming: [],
  };
  for (const x of list)
    r[
      x.state === "COMPLETED"
        ? "completed_excluded"
        : !valid(x.due)
          ? "unresolved"
          : x.due < clock
            ? "overdue"
            : x.due === clock
              ? "due"
              : "upcoming"
    ].push(x.id);
  return r;
}
export function stageRecovery(snapshot, current) {
  if (!snapshot.same_tenant) return "DENIED";
  if (
    !snapshot.manifest_matches ||
    new Set(snapshot.journal_receipts).size !== snapshot.journal_receipts.length
  )
    return "INTEGRITY_FAILURE";
  return snapshot.repeat
    ? "EXISTING_RECEIPT"
    : snapshot.snapshot_revision < current
      ? "STALE_REVISION"
      : "RECOVERY_STAGED";
}
export function evaluate(p) {
  if (!p.anchor) return "MISSING_SOURCE";
  if (p.signed_state === "conflicting") return "CONFLICTING";
  if (
    !valid(p.anchor) ||
    p.timezone !== zone ||
    p.calendar !== "calendar-days" ||
    p.signed_state !== "confirmed"
  )
    return "UNCERTAIN";
  if (
    p.rule_id === "R-SYNTH-CLOSING" &&
    valid(p.candidate_due) &&
    p.offset_days === 0
  )
    return "AMENDMENT_PROPOSED";
  return p.rule_id === "R-10" && p.offset_days === 10
    ? "DUE_PROPOSED"
    : "UNCERTAIN";
}
export function draftGuard(verified, pending) {
  return !verified
    ? "UNKNOWN_RECIPIENT"
    : pending === "responded"
      ? "NO_ACTION"
      : "DRAFT_STAGED";
}
export function property(p) {
  if (!["FIXTURE", "MANUAL"].includes(p.provider_key) || !p.rights_confirmed)
    return "DENIED";
  const delta = Date.parse(p.as_of) - Date.parse(p.observed_at);
  return delta >= 0 && delta <= p.ttl_seconds * 1000
    ? "FACT_AVAILABLE"
    : "STALE_SOURCE";
}
export function fields(pages) {
  const hits = [],
    warnings = [];
  pages.forEach(({ text, confidence, native }, i) => {
    if (native) {
      const dateList = (x) =>
        (x.match(/\d{4}-\d{2}-\d{2}/g) || []).sort().join();
      if (dateList(native) !== dateList(text))
        warnings.push(
          "Page " +
            (i + 1) +
            " • PDF text and OCR dates differ. Inspect original.",
        );
    }
    if (!text.trim() || confidence < 65)
      warnings.push("Page " + (i + 1) + " • blank or uncertain recognition");
    for (const line of text.split(/\n/)) {
      for (const m of line.matchAll(
        /\b(acceptance|accepted|closing|close)(?:\s+(?:date|confirmed|candidate|on))?\s*[:=-]?\s*(\d[\d/?-]*)/gi,
      )) {
        const key = /^a/i.test(m[1]) ? "anchor" : "closing";
        if (valid(m[2])) hits.push({ key, value: m[2], page: i + 1, line });
        else
          warnings.push("Page " + (i + 1) + " • ambiguous " + m[1] + " date");
      }
    }
  });
  for (const k of ["anchor", "closing"])
    if (new Set(hits.filter((h) => h.key === k).map((h) => h.value)).size > 1)
      warnings.push("Multiple values for " + k);
  return {
    hits,
    warnings,
    unsigned: pages.some((p) =>
      /\b(unsigned|draft)\b/i.test(p.text + " " + (p.native || "")),
    ),
  };
}
export function gate(p, expected, effect) {
  if (
    !p.registered ||
    p.capability !== "deadline-evaluate" ||
    p.capability_version !== "1.0"
  )
    return "UNREGISTERED_CAPABILITY";
  if (
    effect !== "READ" ||
    !p.actor_authorized ||
    !p.scope_valid ||
    p.budget < 1 ||
    p.approval_state !== "none"
  )
    return "DENIED";
  if (p.current_revision !== expected) return "STALE_REVISION";
  return p.prior_intent === "same"
    ? "EXISTING_RECEIPT"
    : p.prior_intent === "different"
      ? "DUPLICATE_OPERATION"
      : "READ_ALLOWED";
}
