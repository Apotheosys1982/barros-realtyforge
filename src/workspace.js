import {
  canonical,
  check,
  uid,
  sha,
  valid,
  strict,
  stageRecovery,
  fields,
  missing,
  today,
  add,
  inspections,
  draftGuard,
} from "./domain.js";
export const stages = [
  "Intake",
  "Under contract",
  "In escrow",
  "Due diligence",
  "Closing",
  "Archived",
];
export const checklist = ["Agreement", "Inspection", "Disclosure"];
export const kinds = [...checklist, "Amendment", "Other"];
export const now = () => new Date().toISOString();
export const empty = () => ({
  version: 1,
  tenant: "evaluation",
  actor: "operator",
  workspace: uid(),
  rev: 0,
  deals: [],
  docs: [],
  contacts: [],
  drafts: [],
  messages: [],
  receipts: [],
});
export const active = (s) => s.deals.filter((d) => d.stage !== "Archived");
export const gaps = (d) => missing(checklist, d.present);
export function milestones(d) {
  return [
    {
      name: "Inspection",
      due: inspections(d.anchor),
      rule:
        "R-10 v1 · Acceptance " +
        (d.anchor || "missing") +
        " + 10 calendar days",
      source: d.anchorSource,
    },
    {
      name: "Closing",
      due: d.closing,
      rule: "R-SYNTH-CLOSING v1 · Explicit date",
      source: d.closingSource,
    },
  ].map((m) => ({
    ...m,
    deal: d.id,
    state: !m.due
      ? "Missing anchor"
      : d.done.includes(m.name + m.due)
        ? "Completed"
        : m.due < today()
          ? "Overdue"
          : m.due === today()
            ? "Due today"
            : "Upcoming",
  }));
}
export function sample() {
  const s = empty();
  [
    "1840 Ridgeline Dr",
    "2727 Oak Terrace",
    "419 Monte Vista Ave",
    "3300 Laurel Canyon Rd",
  ].forEach((name, i) => {
    const d = {
      id: uid(),
      name,
      city:
        ["Los Angeles", "Pasadena", "San Marino", "Studio City"][i] + ", CA",
      side: i % 2 ? "Seller" : "Buyer",
      stage: stages[i + 1],
      image: i,
      source: "Synthetic starter register • Lot " + (i + 1),
      anchor: add(today(), [-9, -6, -4, -16][i]),
      closing: add(today(), [15, 11, 23, 2][i]),
      anchorSource: "Manual fixture",
      closingSource: "Manual fixture",
      present:
        i === 3
          ? [...checklist]
          : i === 2
            ? ["Agreement"]
            : ["Agreement", "Disclosure"],
      done: [],
      responses: [],
      versions: [],
    };
    if (i === 3) d.done.push("Inspection" + inspections(d.anchor));
    s.deals.push(d);
    s.contacts.push({
      id: uid(),
      deal: d.id,
      name: ["Maya Chen", "Alex Reed", "Rowan Kim", "Taylor Lee"][i],
      role: d.side,
      email: "example" + i + "@example.invalid",
      source: "Synthetic starter register",
    });
    if (i !== 3) {
      const text =
        i === 0
          ? "UNSIGNED DRAFT\nClosing date: " + add(today(), 18)
          : i === 1
            ? "Inspection\nDate: ??/??"
            : "Disclosure\nAwaiting reviewer";
      s.docs.push({
        id: uid(),
        deal: d.id,
        name: [
          "Closing amendment",
          "Inspection report",
          "Disclosure statement",
        ][i],
        kind: ["Amendment", "Inspection", "Disclosure"][i],
        type: "fixture",
        pages: [{ text, confidence: 100 }],
        status: "Pending",
        at: now(),
        ...fields([{ text, confidence: 100 }]),
      });
    }
  });
  return s;
}
export const bytes = (str) =>
  Uint8Array.from(atob(str), (c) => c.charCodeAt(0));
export function encode(buffer) {
  let str = "",
    a = new Uint8Array(buffer);
  for (let i = 0; i < a.length; i += 16384)
    str += String.fromCharCode(...a.subarray(i, i + 16384));
  return btoa(str);
}
export async function verifyDoc(d) {
  check(kinds.includes(d.kind) && d.pages?.length > 0 && d.pages.length <= 20);
  if (d.type === "fixture") {
    check(!d.data);
    return;
  }
  check(
    ["image/png", "image/jpeg", "application/pdf"].includes(d.type) &&
      d.rights === true &&
      d.data.length < 21100000,
  );
  const b = bytes(d.data);
  check(
    b.length === d.size && (await sha(b)) === d.hash,
    "Original integrity failure",
  );
  check(
    canonical(fields(d.pages)) ===
      canonical({ hits: d.hits, warnings: d.warnings, unsigned: d.unsigned }),
    "Field integrity failure",
  );
}
function briefText(s, d, type) {
  const need = gaps(d).filter((x) => !d.responses.includes(x));
  if (type !== "Status update")
    check(
      draftGuard(true, need.length ? "pending" : "responded") ===
        "DRAFT_STAGED",
      "No outstanding request. A response or document was recorded.",
    );
  const people = s.contacts.filter((c) => c.deal === d.id && c.role === d.side);
  const contact =
    people.length === 1 &&
    people[0].email &&
    !s.contacts.some(
      (c) =>
        c !== people[0] &&
        c.email.toLowerCase() === people[0].email.toLowerCase(),
    )
      ? people[0]
      : null;
  const body =
    type === "Status update"
      ? d.stage +
        ". " +
        (d.closing
          ? "Confirmed closing date " + d.closing + ". "
          : "Closing date unconfirmed. ") +
        (gaps(d).length
          ? "Outstanding records include " + gaps(d).join(", ") + "."
          : "Checklist complete.")
      : (type === "Reminder" ? "Following up on our request. " : "") +
        "Please provide the following records for review — " +
        need.join(", ") +
        ".";
  return (
    "Hello" +
    (contact ? " " + contact.name : "") +
    ",\n\n" +
    d.name +
    " • " +
    body +
    "\n\nThank you."
  );
}
export function draft(s, d, type) {
  const text = briefText(s, d, type);
  check(
    !s.drafts.some((f) => f.deal === d.id && f.text === text),
    "An identical draft is already saved.",
  );
  return text;
}
const allowed = {
  create: "name city side source",
  stage: "stage",
  contact: "name role email id",
  register: "doc",
  review: "id anchor closing decision reason",
  draft: "type",
  response: "item",
  complete: "name",
  archiveDraft: "id",
  message: "item",
};
const validateText = (v, n = 140) =>
  typeof v === "string" && v.trim() && v.length <= n;
function scope(s, c) {
  check(
    c &&
      Object.hasOwn(allowed, c.op) &&
      c.effect === "LOCAL" &&
      c.actor === "operator" &&
      s.actor === c.actor &&
      s.workspace === c.workspace &&
      s.tenant === c.tenant &&
      c.tenant === "evaluation",
    "Denied",
  );
  check(
    Object.keys(c).sort().join() ===
      "actor,deal,effect,id,op,payload,rev,tenant,workspace" &&
      validateText(c.id) &&
      Object.keys(c.payload).sort().join() ===
        allowed[c.op].split(" ").sort().join(),
    "Invalid capability arguments",
  );
}
export const intent = (s, op, deal, payload) => ({
  actor: s.actor,
  tenant: s.tenant,
  workspace: s.workspace,
  rev: s.rev,
  id: uid(),
  op,
  deal,
  payload,
  effect: "LOCAL",
});
export function authority() {
  const grants = new Map();
  return {
    async approve(s, c, clock = Date.now()) {
      scope(s, c);
      check(c.rev === s.rev, "Stale revision");
      const token = uid(),
        digest = await sha(canonical(c));
      grants.set(token, { digest, expires: clock + 120000 });
      return token;
    },
    revoke(token) {
      grants.delete(token);
    },
    async apply(s, raw, token) {
      const c = strict(raw, 48000000);
      scope(s, c);
      const digest = await sha(canonical(c)),
        receipt = s.receipts.find((r) => r.id === c.id);
      if (receipt) {
        check(receipt.digest === digest, "Duplicate operation");
        return { state: s, receipt, replay: true };
      }
      const grant = grants.get(token);
      grants.delete(token);
      check(c.rev === s.rev, "Stale revision");
      check(
        grant && grant.digest === digest && grant.expires > Date.now(),
        "Approval invalid, revoked or expired",
      );
      const w = structuredClone(s),
        p = c.payload,
        at = now();
      let d = w.deals.find((a) => a.id === c.deal),
        detail = "",
        source = "";
      check(
        d || (["create", "message"].includes(c.op) && c.deal === ""),
        "Unknown transaction",
      );
      if (c.op === "create") {
        check(
          validateText(p.name) &&
            validateText(p.city) &&
            validateText(p.source) &&
            ["Buyer", "Seller"].includes(p.side),
        );
        d = {
          ...p,
          id: uid(),
          stage: "Intake",
          anchor: "",
          closing: "",
          present: [],
          done: [],
          responses: [],
          versions: [],
        };
        w.deals.unshift(d);
        detail = p.name;
      } else if (c.op === "stage") {
        check(stages.includes(p.stage));
        d.stage = detail = p.stage;
      } else if (c.op === "contact") {
        check(
          validateText(p.name) &&
            validateText(p.role) &&
            typeof p.email === "string" &&
            (!p.email || /^[^\s@]+@example\.invalid$/i.test(p.email)),
          "Use a synthetic @example.invalid email or leave blank.",
        );
        const contact = {
          ...p,
          deal: d.id,
          source: "Operator review " + at,
          id: p.id || uid(),
        };
        if (p.id) {
          const i = w.contacts.findIndex(
            (a) => a.id === p.id && a.deal === d.id,
          );
          check(i >= 0);
          w.contacts[i] = contact;
        } else w.contacts.push(contact);
        detail = p.name;
      } else if (c.op === "register") {
        const f = p.doc;
        check(
          f.type !== "fixture" &&
            f.deal === d.id &&
            f.status === "Pending" &&
            validateText(f.name, 255),
        );
        check(
          !w.docs.some((a) => a.id === f.id || a.hash === f.hash),
          "Duplicate source. Original already preserved.",
        );
        await verifyDoc(f);
        w.docs.unshift(f);
        detail = f.name;
        source = f.id;
      } else if (c.op === "review") {
        const f = w.docs.find((x) => x.id === p.id && x.deal === d.id);
        check(
          f &&
            f.status === "Pending" &&
            ["Approved", "Rejected"].includes(p.decision),
        );
        source = f.id;
        if (p.decision === "Approved") {
          check(
            !f.unsigned,
            "Unsigned draft held. Reject or supply a confirmed replacement.",
          );
          for (const k of ["anchor", "closing"])
            if (p[k]) {
              check(valid(p[k]), "Use an unambiguous ISO date");
              const hit = f.hits.find((h) => h.key === k && h.value === p[k]);
              if (!hit || (d[k] && d[k] !== p[k]))
                check(
                  validateText(p.reason, 500),
                  "Explain this correction or replacement.",
                );
              d[k] = p[k];
              d[k + "Source"] =
                f.name + (hit ? " • p. " + hit.page : " • operator correction");
              d[k + "Doc"] = f.id;
            }
          check(
            !d.anchor || !d.closing || d.anchor <= d.closing,
            "Closing precedes acceptance.",
          );
          if (checklist.includes(f.kind) && !d.present.includes(f.kind))
            d.present.push(f.kind);
        }
        f.status = p.decision;
        f.review = { ...p, at, actor: c.actor };
        detail = f.name + " • " + p.decision;
      } else if (c.op === "complete") {
        const m = milestones(d).find(
          (x) => x.name === p.name && x.due && x.state !== "Completed",
        );
        check(m);
        d.done.push(m.name + m.due);
        detail = m.name;
      } else if (c.op === "draft") {
        check(
          ["Status update", "Reminder", "Missing records"].includes(p.type),
        );
        w.drafts.unshift({
          id: uid(),
          deal: d.id,
          text: draft(w, d, p.type),
          type: p.type,
          rev: s.rev,
          status: "Review",
          at,
        });
        detail = p.type;
      } else if (c.op === "archiveDraft") {
        const f = w.drafts.find(
          (x) => x.deal === d.id && x.id === p.id && x.status === "Review",
        );
        check(f);
        f.status = "Reviewed";
        detail = f.type;
      } else if (c.op === "response") {
        check(gaps(d).includes(p.item) && !d.responses.includes(p.item));
        d.responses.push(p.item);
        detail = p.item;
        for (const f of w.drafts)
          if (
            f.deal === d.id &&
            f.type !== "Status update" &&
            f.status === "Review"
          )
            f.status = "Superseded";
      } else if (c.op === "message") {
        check(validateText(p.item.q, 500) && Array.isArray(p.item.lines));
        w.messages = [...w.messages.slice(-19), p.item];
        detail = "Deterministic read";
      }
      if (
        [
          "review",
          "create",
          "stage",
          "complete",
          "contact",
          "response",
        ].includes(c.op) &&
        p.decision !== "Rejected"
      ) {
        d.versions.unshift({
          at,
          rev: s.rev + 1,
          stage: d.stage,
          anchor: d.anchor,
          closing: d.closing,
          present: [...d.present],
          source,
          detail,
          change: p,
        });
        for (const f of w.drafts)
          if (f.deal === d.id && f.status === "Review") f.status = "Superseded";
      }
      check(
        JSON.stringify(w).length < 85000000,
        "Workspace limit reached. Preserve a snapshot before adding records.",
      );
      const r = {
        id: c.id,
        digest,
        actor: c.actor,
        deal: d?.id || "",
        op: c.op,
        rev: ++w.rev,
        detail,
        source,
        at,
      };
      w.receipts.unshift(r);
      return { state: w, receipt: r };
    },
  };
}
export async function snapshot(s) {
  return JSON.stringify({ data: s, hash: await sha(canonical(s)) });
}
export async function stage(raw, current, allowIndependent = false) {
  const { data: s, hash } = strict(raw, 100000000);
  check(typeof s.workspace === "string" && /^[a-f0-9-]{36}$/.test(s.workspace));
  if (allowIndependent && current.workspace !== s.workspace)
    current = { ...empty(), workspace: s.workspace };
  check(
    s.version === 1 &&
      s.tenant === "evaluation" &&
      s.actor === "operator" &&
      s.workspace === current.workspace,
    "Wrong workspace",
  );
  check(
    hash && hash === (await sha(canonical(s))),
    "Snapshot checksum mismatch",
  );
  check(
    s.rev === s.receipts.length &&
      s.receipts.every((x, i) => x.rev === s.rev - i) &&
      [s.deals, s.docs, s.contacts, s.drafts, s.messages].every(Array.isArray),
  );
  const verdict = stageRecovery(
    {
      same_tenant: true,
      manifest_matches: true,
      snapshot_revision: s.rev,
      journal_receipts: s.receipts.map((r) => r.id),
    },
    current.rev,
  );
  check(verdict !== "INTEGRITY_FAILURE");
  for (const a of [s.deals, s.docs, s.contacts, s.drafts])
    check(
      a.every((x) => /^[a-z0-9-]{36}$/.test(x.id)) &&
        new Set(a.map((x) => x.id)).size === a.length,
    );
  for (const d of s.deals) {
    check(
      ["Buyer", "Seller"].includes(d.side) &&
        stages.includes(d.stage) &&
        validateText(d.name) &&
        validateText(d.city) &&
        validateText(d.source),
    );
    check(
      [d.anchor, d.closing].every((x) => !x || valid(x)) &&
        [d.done, d.responses, d.present, d.versions].every(Array.isArray),
    );
    check(
      [d.anchorSource, d.closingSource].every(
        (x) => !x || validateText(x, 400),
      ),
    );
  }
  for (const a of [...s.contacts, ...s.docs, ...s.drafts])
    check(s.deals.some((d) => d.id === a.deal));
  for (const d of s.docs) {
    check(
      ["Pending", "Approved", "Rejected"].includes(d.status) &&
        Array.isArray(d.pages) &&
        d.pages.every((p) => typeof p.text === "string"),
    );
    check(
      canonical(fields(d.pages)) ===
        canonical({ hits: d.hits, warnings: d.warnings, unsigned: d.unsigned }),
    );
    await verifyDoc(d);
  }
  check(
    s.messages.every((m) => Array.isArray(m.lines) && typeof m.q === "string"),
  );
  check(
    s.receipts.every(
      (r) =>
        typeof r.at === "string" &&
        Number.isFinite(Date.parse(r.at)) &&
        /^[a-f0-9]{64}$/.test(r.digest),
    ),
  );
  check(
    current.receipts.every(
      (r) =>
        s.rev < r.rev ||
        s.receipts.some((z) => z.rev === r.rev && z.digest === r.digest),
    ),
    "History diverged",
  );
  return { verdict, state: s };
}
