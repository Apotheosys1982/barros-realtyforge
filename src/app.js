import {
  House,
  Layers,
  File,
  Flag,
  Users,
  SquareCheck,
  PenLine,
  History,
  Settings,
  ChevronRight,
  Sparkles,
  Search,
  Plus,
  ArrowRight,
  MapPin,
  X,
  Menu,
  FileText,
  Download,
  Upload,
  ArrowLeft,
  ShieldCheck,
  Check,
  ChevronDown,
} from "lucide";
import { check, uid, match, today, zone, add, valid } from "./domain.js";
import {
  empty,
  active,
  authority,
  checklist,
  kinds,
  stages,
  gaps,
  milestones,
  intent,
  bytes,
  stage,
  snapshot,
  draft,
} from "./workspace.js";
import { ask, menu } from "./executive.js";
import { disk } from "./storage.js";
const $ = (x) => document.querySelector(x),
  app = $("#app"),
  modal = $("#modal");
const esc = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (k) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        k
      ],
  );
const icon = ([tag, attrs, children = []]) =>
  `<${tag} ${Object.entries(attrs)
    .map(([k, v]) => k + '="' + v + '"')
    .join(" ")}>${children.map(icon).join("")}</${tag}>`;
const btn = (a, label, cl = "", id = "") =>
  `<button type="button" class="${cl}" data-a="${a}" data-id="${esc(id)}">${label}</button>`;
const badge = (v, c = "") => `<span class="badge ${c}">${esc(v)}</span>`;
const nothing = (t) => `<p class="empty">${t}</p>`;
const format = (
  date,
  opts = { month: "short", day: "numeric", year: "numeric" },
) =>
  date
    ? new Date(date + "T12:00Z").toLocaleDateString("en-US", {
        ...opts,
        timeZone: "UTC",
      })
    : "Unconfirmed";
const sections = {
  Overview: House,
  Transactions: Layers,
  Documents: File,
  Milestones: Flag,
  Contacts: Users,
  "Review queue": SquareCheck,
  Drafts: PenLine,
  History,
  Settings,
};
const auth = authority();
let key = localStorage.getItem("rf-key") || "active",
  s = await disk(null, null, key),
  page = "Overview",
  selected = "",
  scope = "",
  timer,
  staged,
  busy = false,
  controller,
  returnPage = "Overview";
const deal = (id) => s.deals.find((x) => x.id === id);
const doc = (id) => s.docs.find((x) => x.id === id);
const pending = () => s.docs.filter((f) => f.status === "Pending");
const dates = () =>
  active(s)
    .flatMap(milestones)
    .sort((a, b) => (a.due || "z").localeCompare(b.due || "z"));
const choices = (arr, v) =>
  arr
    .map((x) => `<option ${x === v ? "selected" : ""}>${esc(x)}</option>`)
    .join("");
const options = (id) =>
  s.deals
    .map(
      (d) =>
        `<option value="${esc(d.id)}" ${id === d.id ? "selected" : ""}>${esc(d.name)}</option>`,
    )
    .join("");
const pick = (id) =>
  `<label>Transaction<select required name="deal">${options(id)}</select></label>`;
const input = (n, l, v = "", type = "text", req = true) =>
  `<label>${l}<input type="${type}" name="${n}" value="${esc(v)}" maxlength="140" ${req ? "required" : ""}></label>`;
function toast(t) {
  clearTimeout(timer);
  $("#toast").textContent = t;
  timer = setTimeout(() => ($("#toast").textContent = ""), 4200);
}
function pop(title, body, wide = false) {
  modal.className = wide ? "wide" : "";
  modal.innerHTML = `<div class="flex"><h2>${esc(title)}</h2>${btn("close", icon(X) + '<span class="sr">Close</span>', "plain")}</div><div role="alert"></div>${body}`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
function form(name, content, submit, id = "") {
  return `<form data-form="${name}" data-id="${esc(id)}">${content}<button class="primary">${submit}</button></form>`;
}
function link(d) {
  return btn("deal", esc(d.name), "text", d.id);
}
function nav(p, id = "") {
  modal.close();
  if (p === "Transaction" && page !== "Transaction") returnPage = page;
  selected = id;
  scope = id;
  page = p;
  render();
  window.scrollTo(0, 0);
}
async function commit(op, id, payload) {
  const c = intent(s, op, id, payload),
    grant = await auth.approve(s, c);
  const { state } = await auth.apply(s, JSON.stringify(c), grant);
  s = await disk(state, s, key);
  return s.receipts[0];
}
function transactions(list) {
  return (
    `<div class="tr labels"><span>Property</span><span>Side</span><span>Stage</span></div>` +
    (list
      .map((d) =>
        btn(
          "deal",
          `<span class="property"><i class="home h${Number(d.image)}">${d.image == null ? icon(House) : ""}</i><span><strong>${esc(d.name)}</strong><small>${esc(d.city)}</small></span></span><span>${esc(d.side)}</span>${badge(d.stage, "b" + stages.indexOf(d.stage))}${icon(ChevronRight)}`,
          "tr row",
          d.id,
        ),
      )
      .join("") || nothing("No transactions yet. Create one to begin."))
  );
}
function documents(list) {
  return (
    list
      .map((f) =>
        btn(
          "inspect",
          `${icon(FileText)}<span class="grow"><strong>${esc(f.name)}</strong><small>${esc(deal(f.deal).name)} · ${esc(f.kind)} · ${f.pages.length} page${f.pages.length === 1 ? "" : "s"}</small></span>${badge(f.status === "Pending" && f.unsigned ? "Unsigned hold" : f.status, f.status === "Pending" ? "b3" : "")}${icon(ChevronRight)}`,
          "row",
          f.id,
        ),
      )
      .join("") || nothing("No documents in this view.")
  );
}
function schedule(list) {
  return (
    list
      .map((m) =>
        btn(
          "deal",
          `<span class="date">${m.due ? format(m.due, { month: "short" }) : "—"}<b>${m.due?.slice(-2) || "?"}</b></span><span class="grow"><strong>${m.name}${m.state === "Upcoming" ? "" : " · " + m.state}</strong><small>${icon(MapPin)} ${esc(deal(m.deal).name)}</small></span>${icon(ChevronRight)}`,
          "row event",
          m.deal,
        ),
      )
      .join("") || nothing("No upcoming dates.")
  );
}
const panel = (title, body, action = "", sub = "") =>
  `<section><div class="flex"><h2>${title}</h2>${action}</div>${sub ? "<p>" + sub + "</p>" : ""}${body}</section>`;
const more = (p, label = "View all") =>
  btn("nav", label + icon(ArrowRight), "text", p);
function overview() {
  const list = active(s),
    events = dates().filter((m) => m.due && m.state !== "Completed"),
    h = new Date().getHours();
  return `<h1>Good ${h < 12 ? "morning" : h < 18 ? "afternoon" : "evening"}, John</h1><p>${format(today(), { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</p>
 <article><h2>Daily briefing</h2><p>A look at what needs your attention today.</p>
 <div class="metrics">${[
   [pending().length, "Pending reviews", "Review queue"],
   [
     list.reduce((n, d) => n + gaps(d).length, 0),
     "Missing records",
     "Missing records",
   ],
   [
     events.filter((m) => m.due >= today()).length,
     "Upcoming milestones",
     "Milestones",
   ],
 ]
   .map(([n, k, p]) => btn("nav", "<b>" + n + "</b>" + k, "plain", p))
   .join("")}</div>
 ${btn("brief", "View briefing " + icon(ArrowRight), "primary")}</article>
 <div class="columns"><div>${panel("Active transactions", transactions(list.slice(0, 5)), more("Transactions"))}
 ${panel("Review queue", documents(pending().slice(0, 4)), more("Review queue", "View queue"))}</div>
 <div>${panel("Up next", schedule(events.slice(0, 5)), more("Milestones"), "Confirmed dates · Pacific time")}${panel("Drafts to review", drafts(s.drafts.filter((f) => f.status === "Review").slice(0, 2)), more("Drafts"))}</div></div>`;
}
function drafts(list) {
  return (
    list
      .map(
        (x) =>
          `<details><summary>${esc(x.type)} · ${esc(deal(x.deal).name)} ${badge(x.status)}</summary><p>Revision ${x.rev} · Local draft only</p><pre>${esc(x.text)}</pre>${link(deal(x.deal))} ${x.status === "Review" ? btn("mark", "Mark reviewed", "", x.id) : ""}</details>`,
      )
      .join("") || nothing("No drafts here. Prepare one from a transaction.")
  );
}
function requirement(d, x) {
  const files = s.docs.filter(
    (f) => f.deal === d.id && f.kind === x && f.status !== "Rejected",
  );
  const latest = files.find((f) => f.status === "Approved") || files[0];
  return (
    '<div class="item flex">' +
    (latest ? btn("inspect", x, "text", latest.id) : x) +
    (d.present.includes(x)
      ? badge("Confirmed")
      : latest
        ? badge("Review pending", "b3")
        : d.responses.includes(x)
          ? badge("Reply logged · missing", "b3")
          : btn("response", "Missing · Log reply", "", x)) +
    "</div>"
  );
}
function contacts(list) {
  return (
    list
      .map((c) =>
        btn(
          "editcontact",
          `${icon(Users)}<span class="grow"><strong>${esc(c.name)} · ${esc(c.role)}</strong><small>${esc(deal(c.deal).name)} · ${esc(c.email || "Missing email")}</small></span>${s.contacts.some((a) => a !== c && match(c, a)) ? badge("Check duplicate", "b3") : ""}${icon(ChevronRight)}`,
          "row",
          c.id,
        ),
      )
      .join("") || nothing("No contacts.")
  );
}
function detail(d) {
  return `${btn("nav", icon(ArrowLeft) + esc(returnPage), "text", returnPage)}<h1>${esc(d.name)}</h1><p>${esc(d.city)} · ${d.side} side · Source — ${esc(d.source)}</p><div class="actions">${btn("upload", icon(Upload) + "Import document", "primary", d.id)}${btn("compose", "Prepare draft", "", d.id)}${btn("stage", esc(d.stage) + icon(ChevronDown), "", d.id)}</div>
 <div class="columns"><div>${panel("Documents", documents(s.docs.filter((f) => f.deal === d.id)))}
 ${panel(
   "Milestones",
   milestones(d)
     .map(
       (m) =>
         `<div class="item"><strong>${m.name} · ${format(m.due)}</strong> ${badge(m.state, m.state === "Overdue" ? "b3" : "")}<p>${m.rule} · ${zone}</p>${doc(m.name === "Closing" ? d.closingDoc : d.anchorDoc) ? btn("inspect", esc(m.source), "text", m.name === "Closing" ? d.closingDoc : d.anchorDoc) : esc(m.source)} ${m.due && m.state !== "Completed" ? btn("done", "Mark complete", "", m.name) : ""}</div>`,
     )
     .join(""),
 )}
 ${panel("Approved revisions", d.versions.map((v) => `<div class="item">#${v.rev} · ${esc(v.detail)}<small>${esc(v.stage)} · Closing ${esc(v.closing || "unconfirmed")} · ${esc(v.at)}</small></div>`).join("") || nothing("Starter record"))}</div>
 <div>${panel("Required records", checklist.map((x) => requirement(d, x)).join(""))}
 ${panel("Contacts", contacts(s.contacts.filter((c) => c.deal === d.id)), btn("contact", "Add contact", "text", d.id))}
 ${panel("Drafts", drafts(s.drafts.filter((f) => f.deal === d.id)))}</div></div>`;
}
function view() {
  switch (page) {
    case "Overview":
      return overview();
    case "Transaction":
      return detail(deal(selected));
    case "Transactions":
      return panel("All transactions", transactions(s.deals));
    case "Missing records":
      return panel(
        "Outstanding checklist",
        active(s)
          .filter((d) => gaps(d).length)
          .map(
            (d) =>
              `<div class="item">${link(d)}<p>${gaps(d).join(" · ")}</p></div>`,
          )
          .join("") || nothing("No missing records"),
      );
    case "Documents":
    case "Review queue":
      return panel(
        page === "Documents" ? "Evidence library" : "Pending decisions",
        documents(page === "Documents" ? s.docs : pending()),
        btn("upload", "Import document", "primary"),
      );
    case "Milestones":
      return panel(
        "Transaction schedule",
        schedule(dates()),
        "",
        "Pacific time · Fictional calendar rules",
      );
    case "Contacts":
      return panel(
        "People by transaction",
        contacts(s.contacts),
        btn("contact", "Add contact", "primary"),
      );
    case "Drafts":
      return panel(
        "Review only · No transmission",
        drafts(s.drafts),
        btn("compose", "Prepare draft", "primary"),
      );
    case "History":
      return panel(
        "Local receipts",
        s.receipts
          .map(
            (r) =>
              `<details><summary>#${r.rev} · ${esc(r.op)} · ${esc(r.detail)}<small>${esc(deal(r.deal)?.name)} ${r.at}</small></summary><pre>${esc(JSON.stringify(r, null, 2))}</pre></details>`,
          )
          .join("") || nothing("No operations recorded yet."),
      );
    case "Settings":
      return (
        panel(
          "Workspace & recovery",
          `<p>Public evaluation · Fictional data only. Stored in this browser profile, without account isolation or application encryption. Export before clearing browser data.</p><p>Workspace ${esc(s.workspace)} · Revision ${s.rev}</p><div class="actions">${btn("export", icon(Download) + "Export snapshot", "primary")}${btn("import", "Stage recovery")}${btn("switch", "Switch workspace")}</div>`,
        ) +
        panel(
          "Operating limits",
          '<p>CognitionForge rc.10 · Deterministic reads. Inference off. No email, CRM, MLS, calendar or financial actions.</p><p>R-10 v1 adds ten calendar days to confirmed acceptance. Closing requires a reviewed explicit date. America/Los_Angeles. Synthetic rules only.</p><a href="/notices.txt" target="_blank" rel="noopener">Component notices</a>',
        )
      );
  }
}
function render() {
  app.innerHTML = `<aside><div class="brand"><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M2 44h44M8 44V26l17-9v27M16 44V13L34 3v41M34 14l8 6v24M25 18l5 4v11"/></svg>RealtyForge</div><nav>${Object.entries(
    sections,
  )
    .map(([n, i]) =>
      btn(
        "nav",
        icon(i) + n,
        n === (page === "Transaction" ? "Transactions" : page) ? "chosen" : "",
        n,
      ),
    )
    .join(
      "",
    )}</nav><footer>${btn("nav", "<b>JB</b><span>John Barros<small>Synthetic workspace</small></span>", "plain", "Settings")}</footer></aside>
 <header>${btn("menu", icon(Menu) + '<span class="sr">Menu</span>', "mobile")}${btn("search", icon(Search) + "<span>Search transactions, people, documents…</span><kbd>⌘ K</kbd>", "search")}<input type="checkbox" role="switch" class="sf-mode" title="Toggle color theme" aria-label="Alternate color theme" ${document.documentElement.dataset.mode==="dark"?"checked":""} />${btn("assistant", icon(Sparkles) + "<span>Ask assistant</span>", "ask")}${btn("new", icon(Plus) + "New transaction", "primary")}</header>
 <main><div class="sf-eval">Evaluation · Fictional records only · Saved in this browser · No messages sent</div>${!["Overview", "Transaction"].includes(page) ? "<h1>" + esc(page) + "</h1>" : ""}${view()}</main>`;
}

function inspect(f) {
  const d = deal(f.deal);
  const dates = ["anchor", "closing"]
    .map((k) => {
      const hits = f.hits.filter((h) => h.key === k);
      const value =
        new Set(hits.map((h) => h.value)).size === 1 ? hits[0].value : "";
      return (
        input(
          k,
          (k === "anchor" ? "Acceptance" : "Closing") +
            " · current " +
            esc(d[k] || "unknown"),
          value,
          "date",
          false,
        ) +
        hits
          .map(
            (h) =>
              `<small>p. ${h.page} · ${esc(h.line)} ${d[k] && h.value !== d[k] ? badge("Conflict", "b3") : ""}</small>`,
          )
          .join("")
      );
    })
    .join("");
  pop(
    f.name,
    `${link(d)} · ${esc(f.kind)} · ${esc(f.status)}<p>${esc(f.hash || "Starter fixture · illustrative text")} ${f.data ? btn("download", "Save original", "text", f.id) : ""}</p>
 <div class="columns"><div>${f.pages.map((p, i) => `<div class="item"><strong>Page ${i + 1} · ${f.data ? "OCR " + Number(p.confidence) + "%" : "Fixture"}</strong>${p.url?.startsWith("data:image/jpeg;base64,") ? `<img src="${esc(p.url)}" alt="Page ${i + 1}">` : ""}<pre>${esc(p.text || "No text recognized")}</pre>${p.native ? "<details><summary>Native PDF text</summary><pre>" + esc(p.native) + "</pre></details>" : ""}</div>`).join("")}</div>
 <div>${f.unsigned ? '<p class="warn">Unsigned draft held. Confirmed dates are protected. Import a separately confirmed replacement.</p>' : ""}
 ${f.warnings.map((w) => `<p class="warn">${esc(w)}</p>`).join("")}
 ${f.status === "Pending" ? (f.unsigned ? "<fieldset disabled>" + dates + "</fieldset>" : form("review", dates + input("reason", "Reason for a correction or changed date", "", "text", false) + '<label class="tick"><input type="checkbox" required> I verified the source, dates and authority. Blank dates leave prior values unchanged.</label>', "Approve local revision", f.id)) + btn("reject", "Reject document", "danger", f.id) : "<pre>" + esc(JSON.stringify(f.review, null, 2)) + "</pre>"}</div></div>`,
    true,
  );
}
function assistant() {
  pop(
    "Resident assistant",
    `<p>CognitionForge · Deterministic · No model</p><label>Scope<select id="scope"><option value="">All active transactions</option>${options(scope)}</select></label>
 <div class="prompts">${Object.values(menu)
   .slice(0, 6)
   .map((q) => btn("ask", q, "", q))
   .join("")}</div>
 ${form("ask", '<input required name="q" maxlength="500" aria-label="Ask" placeholder="Ask about this workspace…">', "Ask")}
 ${[...s.messages]
   .reverse()
   .filter((m) => m.id === scope)
   .map(
     (m) =>
       `<div class="item"><strong>${esc(m.q)}</strong><small>Snapshot at revision ${Number(m.rev)}</small>${m.lines.map((l) => (l.deal ? btn(l.doc ? "inspect" : "deal", esc(l.text), "answer", l.doc || l.deal) : "<p>" + esc(l.text) + "</p>")).join("")}${m.key === "prepare" && m.id && m.rev + 1 === s.rev ? btn("compose", "Review draft proposal", "primary", m.id) : ""}<details><summary>Execution trace</summary><pre>${esc(JSON.stringify(m.trace, null, 2))}</pre></details></div>`,
   )
   .join("")}`,
  );
}
async function question(q) {
  const item = await ask(s, scope, q);
  await commit("message", scope, { item });
  render();
  assistant();
}
function save(blob, name) {
  const a = document.createElement("a");
  a.download = name;
  a.href = URL.createObjectURL(blob);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function search(q) {
  const query = q.toLowerCase();
  $("#results").innerHTML =
    transactions(
      s.deals.filter((d) =>
        (d.name + " " + d.city).toLowerCase().includes(query),
      ),
    ) +
    contacts(
      s.contacts.filter((c) =>
        (c.name + " " + c.email).toLowerCase().includes(query),
      ),
    ) +
    documents(
      s.docs.filter((f) =>
        (
          f.name +
          " " +
          f.pages.map((p) => p.text + " " + (p.native || "")).join(" ")
        )
          .toLowerCase()
          .includes(query),
      ),
    );
}
function finish() {
  modal.close();
  render();
  toast("Saved locally · Revision " + s.rev);
}
function draftPreview() {
  const f = modal.querySelector("form"),
    p = new FormData(f);
  try {
    $("#preview").textContent = draft(s, deal(p.get("deal")), p.get("type"));
    f.querySelector("button").disabled = false;
  } catch (e) {
    $("#preview").textContent = e.message;
    f.querySelector("button").disabled = true;
  }
}
async function action(a, id) {
  if (a === "close") {
    controller?.abort();
    modal.close();
    return;
  }
  if (a === "nav") return nav(id);
  if (a === "menu")
    return pop("Workspace", document.querySelector("nav").outerHTML);
  if (a === "deal") return nav("Transaction", id);
  if (a === "search") {
    pop(
      "Search workspace",
      '<input id="lookup" autofocus placeholder="Property, person or document text"><div id="results"></div>',
    );
    search("");
    return;
  }
  if (a === "new")
    return pop(
      "New transaction",
      form(
        "create",
        "<p>Enter fictional information only.</p>" +
          input("name", "Property address") +
          input("city", "City & state") +
          '<label>Side<select name="side"><option>Buyer</option><option>Seller</option></select></label>' +
          input(
            "source",
            "Property source reference",
            "Manual synthetic register",
          ),
        "Create transaction",
      ),
    );
  if (a === "stage")
    return pop(
      "Update stage",
      form(
        "stage",
        '<select name="stage">' + choices(stages, deal(id).stage) + "</select>",
        "Confirm stage",
        id,
      ),
    );
  if (a === "brief") {
    scope = "";
    return question(menu.attention);
  }
  if (a === "assistant") return assistant();
  if (a === "ask") return question(id);
  if (a === "inspect") return inspect(doc(id));
  if (a === "download")
    return save(
      new Blob([bytes(doc(id).data)], { type: doc(id).type }),
      doc(id).name,
    );
  if (a === "upload")
    return pop(
      "Import document",
      form(
        "upload",
        pick(id) +
          '<label>Record type<select name="kind">' +
          choices(kinds) +
          '</select></label><label>PDF, JPEG or PNG · 15 MiB / 20 pages<input type="file" name="file" required accept=".pdf,.png,.jpg,.jpeg"></label><label class="tick"><input type="checkbox" name="rights" required> Fictional, rights-cleared file. Process on this device.</label><p id="progress">English OCR runs locally. Review every field before approval.</p>',
        "Read document",
      ),
    );
  if (a === "contact" || a === "editcontact") {
    const c = a === "editcontact" ? s.contacts.find((x) => x.id === id) : null;
    return pop(
      "Contact review",
      form(
        "contact",
        pick(c?.deal || id) +
          input("name", "Name", c?.name) +
          input("role", "Role", c?.role) +
          input(
            "email",
            "Email · @example.invalid only",
            c?.email,
            "email",
            false,
          ) +
          "<p>Check identity before confirming. Duplicate matches stay separate.</p>",
        "Confirm contact",
        c?.id || "",
      ),
    );
  }
  if (a === "compose") {
    pop(
      "Prepare draft",
      form(
        "compose",
        pick(id) +
          '<select name="type">' +
          choices(["Status update", "Reminder", "Missing records"]) +
          '</select><pre id="preview"></pre><p>Local review only. Nothing will be sent.</p>',
        "Save for review",
      ),
    );
    draftPreview();
    return;
  }
  if (a === "export")
    return save(
      new Blob([await snapshot(s)], { type: "application/json" }),
      "realtyforge-" + s.rev + ".json",
    );
  if (a === "switch")
    return pop(
      "Local workspaces",
      Object.keys(JSON.parse(localStorage.getItem("rf-list") || '{"active":1}'))
        .map((k) =>
          btn(
            "use",
            k === "active"
              ? "Original workspace"
              : "Recovered " + esc(k.slice(0, 8)),
            "row",
            k,
          ),
        )
        .join(""),
    );
  if (a === "use") {
    localStorage.setItem("rf-key", id);
    location.reload();
    return;
  }
  if (a === "import")
    return pop(
      "Stage recovery",
      form(
        "restore",
        '<p>Use your own trusted synthetic exports only. Recovery creates a separate workspace.</p><input name="file" type="file" required>',
        "Verify snapshot",
      ),
    );
  if (a === "recover") {
    const k = uid();
    await disk(staged, null, k);
    const list = JSON.parse(localStorage.getItem("rf-list") || '{"active":1}');
    list[k] = 1;
    localStorage.setItem("rf-list", JSON.stringify(list));
    return action("use", k);
  }
  if (a === "reject")
    await commit("review", doc(id).deal, {
      id,
      anchor: "",
      closing: "",
      decision: "Rejected",
      reason: "",
    });
  else if (a === "done") await commit("complete", selected, { name: id });
  else if (a === "response")
    return pop(
      "Record response",
      "<p>Only log a substantive reply about " +
        esc(id) +
        ". An automatic acknowledgement does not count. This suppresses new reminders for that item. The record stays missing until separately approved.</p>" +
        btn("confirmResponse", "Confirm response", "primary", id),
    );
  else if (a === "confirmResponse")
    await commit("response", selected, { item: id });
  else if (a === "mark")
    await commit("archiveDraft", s.drafts.find((x) => x.id === id).deal, {
      id,
    });
  else return;
  finish();
}
async function submit(f) {
  const p = Object.fromEntries(new FormData(f)),
    { form: a, id } = f.dataset;
  if (a === "ask") return question(p.q);
  if (a === "restore") {
    check(p.file.size <= 100000000);
    const result = await stage(await p.file.text(), s, true);
    staged = result.state;
    return pop(
      "Verified snapshot",
      `<p>${result.verdict} · Revision ${staged.rev} · ${staged.docs.length} documents. Current workspace remains intact.</p>${btn("recover", "Open independent copy", "primary")}`,
    );
  }
  if (a === "upload") {
    controller = new AbortController();
    const { ingest } = await import("./intake.js");
    const file = await ingest(
      p.file,
      p.deal,
      p.kind,
      !!p.rights,
      (t) => ($("#progress").textContent = t),
      controller.signal,
    );
    controller.signal.throwIfAborted();
    await commit("register", p.deal, { doc: file });
    render();
    inspect(file);
    return;
  }
  if (a === "create") {
    const r = await commit(a, "", p);
    return nav("Transaction", r.deal);
  }
  if (a === "review")
    await commit(a, doc(id).deal, { ...p, id, decision: "Approved" });
  if (a === "stage") await commit(a, id, p);
  if (a === "contact")
    await commit(a, p.deal, { id, name: p.name, role: p.role, email: p.email });
  if (a === "compose") await commit("draft", p.deal, { type: p.type });
  finish();
}
async function run(fn) {
  if (busy) return;
  busy = true;
  try {
    await fn();
  } catch (e) {
    if (modal.open) modal.querySelector("[role=alert]").textContent = e.message;
    else toast(e.message);
  } finally {
    busy = false;
    controller = null;
  }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-a]");
  if (b) {
    if (b.dataset.a === "close") return action("close");
    run(() => action(b.dataset.a, b.dataset.id));
  }
});
modal.oncancel = () => controller?.abort();
modal.onsubmit = (e) => {
  e.preventDefault();
  run(() => submit(e.target));
};
modal.onchange = (e) => {
  if (e.target.id === "scope") {
    scope = e.target.value;
    assistant();
  }
  if (e.target.closest("[data-form=compose]")) draftPreview();
};
modal.oninput = (e) => {
  if (e.target.id === "lookup") search(e.target.value);
};
document.onkeydown = (e) => {
  if (!modal.open && (e.metaKey || e.ctrlKey) && e.key === "k") {
    e.preventDefault();
    action("search");
  }
};
render();

// Theme selection survives workspace redraws and never enters the transaction journal.
document.addEventListener("change", (event) => {
  if (event.target.matches(".sf-mode"))
    document.documentElement.dataset.mode = event.target.checked ? "dark" : "light";
});
