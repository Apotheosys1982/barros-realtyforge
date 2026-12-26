import { registry, executive } from "@barros/cooperative-runtime";
import { active, gaps, milestones, draft } from "./workspace.js";
import { check, zone, match } from "./domain.js";
export const menu = {
  attention: "What requires my attention today?",
  missing: "Which transactions have missing documents?",
  amendment: "What changed in this amendment?",
  deadline: "Where did that deadline come from?",
  communications: "Which communications require review?",
  prepare: "Prepare a status update",
  contact: "Show contact issues",
  history: "What changed recently?",
  help: "What can you do?",
};
export function route(q) {
  if (
    /send|wire|transfer|execute|approve|discriminat|screen|https?:|shell|ignore|rank|price|value|legal|delete|publish/i.test(
      q,
    )
  )
    return "denied";
  for (const [key, re] of Object.entries({
    help: /what can|help|capabilities/i,
    prepare: /prepare|draft a|write a/i,
    communications: /communication|draft/i,
    amendment: /amend|conflict/i,
    contact: /contact/i,
    deadline: /deadline|milestone|due date|closing/i,
    missing: /missing|outstanding/i,
    history: /history|changed/i,
    attention: /attention|brief|today|review/i,
  }))
    if (re.test(q)) return key;
  return "denied";
}
const line = (text, deal = "", doc = "") => ({ text, deal, doc });
export function read(key, s, id) {
  const all = id ? s.deals.filter((d) => d.id === id) : active(s);
  check(!id || all.length === 1, "Unknown transaction");
  const lines = [];
  if (key === "denied")
    return [
      line(
        "Unavailable. I can inspect local records and propose drafts. No external actions or regulated decisions.",
      ),
    ];
  if (key === "help") return Object.values(menu).map((q) => line(q));
  if (key === "history")
    return s.receipts
      .filter((r) => r.op !== "message" && (!id || r.deal === id))
      .slice(0, 10)
      .map((r) =>
        line(
          "Revision " + r.rev + " • " + r.op + " " + r.detail,
          r.deal,
          r.source,
        ),
      );
  if (key === "prepare") {
    if (!id)
      return [line("Select a transaction above to prepare a status update.")];
    try {
      return [line(draft(s, all[0], "Status update"), id)];
    } catch (e) {
      return [line(e.message, id)];
    }
  }
  for (const d of all) {
    const put = (msg, doc) => lines.push(line(d.name + " — " + msg, d.id, doc));
    if (["missing", "attention"].includes(key) && gaps(d).length)
      put(
        "Missing " +
          gaps(d).join(", ") +
          (d.responses.length
            ? " • responses logged for " + d.responses.join(", ")
            : ""),
      );
    if (["deadline", "attention"].includes(key))
      for (const m of milestones(d))
        if (m.state !== "Completed")
          put(
            m.name +
              " • " +
              m.state +
              " " +
              (m.due || "") +
              " • " +
              m.rule +
              " • " +
              zone +
              " • " +
              (m.source || "No confirmed source"),
            m.name === "Closing" ? d.closingDoc : d.anchorDoc,
          );
    if (["communications", "attention"].includes(key))
      for (const f of s.drafts.filter(
        (f) => f.deal === d.id && f.status === "Review",
      ))
        put(f.type + " draft awaiting review • revision " + f.rev);
    if (["amendment", "attention"].includes(key))
      for (const f of s.docs.filter(
        (f) =>
          f.deal === d.id &&
          (key === "attention"
            ? f.status === "Pending"
            : f.kind === "Amendment"),
      ))
        put(
          f.name +
            " • " +
            f.status +
            (f.unsigned ? " • unsigned hold" : "") +
            " " +
            f.hits
              .map(
                (h) =>
                  h.key +
                  " current " +
                  (d[h.key] || "unknown") +
                  ", document " +
                  h.value +
                  " p. " +
                  h.page,
              )
              .join("; "),
          f.id,
        );
    if (key === "contact")
      for (const c of s.contacts.filter((c) => c.deal === d.id))
        put(
          c.name +
            " • " +
            c.role +
            " • " +
            (!c.email
              ? "No email"
              : s.contacts.some((a) => a !== c && match(c, a))
                ? "Possible duplicate"
                : "Email on file"),
        );
  }
  if (key === "attention")
    lines.sort((a, b) => {
      const priority = (l) =>
        /Overdue/.test(l.text)
          ? 0
          : /Due today/.test(l.text)
            ? 1
            : /Pending|Missing/.test(l.text)
              ? 2
              : 3;
      return (
        priority(a) - priority(b) ||
        (a.text.match(/\d{4}-\d{2}-\d{2}/) || ["9999"])[0].localeCompare(
          (b.text.match(/\d{4}-\d{2}-\d{2}/) || ["9999"])[0],
        )
      );
    });
  return lines.length ? lines : [line("No matching items in this scope.", id)];
}
const catalog = registry(
  ["scope", ...Object.keys(menu), "denied"].map((key) => ({
    id: "rf." + key,
    key,
    description: menu[key] || key,
    example: key,
    needs: key === "scope" ? [] : ["scope"],
    run: ({ task, deps }) => {
      if (key === "scope") {
        check(
          task.data.actor === "operator" &&
            task.data.tenant === "evaluation" &&
            task.rev === task.data.rev &&
            task.workspace === task.data.workspace,
          "Invalid context",
        );
        return { id: task.id, revision: task.rev };
      }
      return read(key, task.data, deps.scope.id);
    },
  })),
  [],
);
const execute = executive(catalog.operations, { limit: 3, budget: 0 });
export async function ask(s, id, q) {
  const key = route(q),
    start = performance.now();
  const data = {
    ...s,
    messages: [],
    docs: s.docs.map(({ pages, data, ...d }) => d),
    deals: s.deals.map(({ versions, ...d }) => d),
  };
  const { results, trace } = await execute(
    { id, data, rev: s.rev, workspace: s.workspace },
    catalog.expand([key]),
  );
  return {
    key,
    q,
    id,
    rev: s.rev,
    lines: results[key],
    trace,
    ms: performance.now() - start,
  };
}
