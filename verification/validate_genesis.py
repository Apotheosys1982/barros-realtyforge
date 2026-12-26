#!/usr/bin/env python3
"""Read-only Genesis validation, not an application test runner."""
import argparse,datetime,hashlib,json,pathlib,re,sys
import jsonschema
root=pathlib.Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser();p.add_argument("--prepublish",action="store_true");args=p.parse_args()
errors=[]; checked={}
def req(ok,msg):
    if not ok:errors.append(msg)
def load(rel):
    def unique(pairs):
        d={}
        for k,v in pairs:
            if k in d:raise ValueError("duplicate JSON key: "+k)
            d[k]=v
        return d
    return json.loads((root/rel).read_text(),object_pairs_hook=unique)
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def files():
    return {x.relative_to(root).as_posix() for x in root.rglob("*") if x.is_file() and ".git" not in x.relative_to(root).parts and "__pycache__" not in x.relative_to(root).parts}
try:
    current=files()
    mandatory={"README.md","AGENTS.md","CHANGELOG.md","ROADMAP.md","BLACKBOX.json","CONTRIBUTING.md","DEPENDENCIES.md","docs/ARCHITECTURE.md","docs/SECURITY-AND-COMPLIANCE.md","docs/COMPETENCY-EVIDENCE.md","research/MARKET-INTELLIGENCE.md","research/sources.json","research/source-reuse.json","research/pain-points.json","skills/registry.json","specifications/CONTRACTS.md","specifications/contracts.json","specifications/command.schema.json","specifications/response.schema.json","experiments/PLAN.md","experiments/fixtures.json","experiments/fixtures.schema.json","experiments/economics-fixtures.json","experiments/raw-negative.json.txt","verification/ACCEPTANCE.md","verification/REVIEW-PACKET.md","verification/validate_genesis.py","verification/file-inventory.json","receipts/BADGES.json","interventions/PROTOCOL.md","recovery/RECOVERY.md","handoff/CODEX-HANDOFF.md"}
    deferred={"receipts/GENESIS-DOCUMENT-VALIDATION.json","receipts/GENESIS-CLOSURE.json"}
    if not args.prepublish:mandatory |= deferred
    req(mandatory<=current,"Missing required files: "+str(sorted(mandatory-current)))
    inv=load("verification/file-inventory.json")
    listed={x["path"]:x for x in inv["files"]}
    req(len(listed)==len(inv["files"]),"Duplicate manifest path")
    expect=set(listed)|{"verification/file-inventory.json"}|deferred
    req(current<=expect and (set(listed)|{"verification/file-inventory.json"})<=current,"Inventory file set mismatch")
    req(set(inv["deferred_files"])==deferred,"Deferred file list changed")
    for rel,entry in listed.items():
        target=root/rel
        req(target.is_file() and not target.is_symlink() and target.resolve().is_relative_to(root),"Unsafe or missing inventory path: "+rel)
        if target.is_file():req(sha(target)==entry["sha256"] and target.stat().st_size==entry["bytes"],"Hash or size mismatch: "+rel)
    checked["payload_files_hashed"]=len(listed)
    for rel in sorted(current):
        if rel.endswith(".json"):load(rel)
    checked["json_files"]=sum(x.endswith(".json") for x in current)
    # Markdown paths are deliberately relative. Links to deferred closure receipts may be missing on the author's prepublication run.
    links=0
    for rel in sorted(current):
        if rel.endswith(".md"):
            for link in re.findall(r'\[[^\]]*\]\(([^)]+)\)',(root/rel).read_text()):
                if link.startswith(("https://","http://","#","mailto:")):continue
                dest=((root/rel).parent/link.split("#",1)[0]).resolve()
                req(dest.is_relative_to(root),"Outside link "+rel+" -> "+link)
                if not dest.exists():
                    d=dest.relative_to(root).as_posix() if dest.is_relative_to(root) else ""
                    req(args.prepublish and d in deferred,"Missing link "+rel+" -> "+link)
                links+=1
    checked["internal_links"]=links
    reg=load("skills/registry.json");skills=reg["skills"]
    req(len(skills)==18 and len({q["id"] for q in skills})==18 and len({q["name"] for q in skills})==18,"Skill registry identities")
    for q in skills:
        text=(root/q["path"]).read_text()
        req(q["id"] in text and q["name"] in text and all(("## "+s) in text for s in ["Activation","Required inputs","Execution authority","Procedure","Expected outputs","Failure conditions","Stop conditions","Acceptance gates","Relevant source references","Evidence classification"]),"Skill section missing "+q["id"])
        req(all(q[k] is False for k in ["installed","executed","qualified","independently_accepted"]),"Skill qualification inflated "+q["id"])
        req((root/q["reference"]).exists(),"Missing skill reference "+q["id"])
    req({q["path"] for q in skills}=={x for x in current if x.startswith("skills/") and x.endswith("/SKILL.md")},"Skill path mismatch")
    checked["skills"]=len(skills)
    src=load("research/sources.json")["sources"];ids={q["id"] for q in src}
    req(len(ids)==len(src) and all(q["url"].startswith("https://") and q["limits"] and q["finding"] for q in src),"Source register completeness")
    for q in load("research/pain-points.json")["rows"]:
        req(set(q["sources"])<=ids and bool(q["measure"] and q["unknown"]),"Pain matrix reference")
    checked["market_sources"]=len(src)
    reuse=load("research/source-reuse.json");rows=reuse["rows"]
    for q in rows:
        req(re.fullmatch("[a-f0-9]{40}",q["commit"]) is not None and q["repository"] in reuse["inventory"]["public_repositories"]+["agentic-labs/pi-mono"],"Missing/public reuse commit "+q["id"])
        req(q["classification"] in ["DirectReuseCandidate","AdaptedReuseCandidate","ArchitecturalReference","Deferred","Rejected"] and not q["executed_in_realtyforge"],"Reuse status "+q["id"])
        req(all(re.fullmatch("[a-f0-9]{40}",item["blob"]) for item in q["reviewed_paths"]),"Missing blob "+q["id"])
        req(all(q[k] for k in ["rights","required_checks","portability","dependencies","existing_evidence"]), "Incomplete reuse "+q["id"])
    checked["public_reuse_rows"]=len(rows);checked["public_pinned_path_observations"]=sum(len(q["reviewed_paths"]) for q in rows)
    schema=load("specifications/command.schema.json");response=load("specifications/response.schema.json");fschema=load("experiments/fixtures.schema.json")
    for x in (schema,response,fschema):jsonschema.Draft202012Validator.check_schema(x)
    f=load("experiments/fixtures.json")
    jsonschema.validate(f,fschema)
    v=jsonschema.Draft202012Validator(schema,format_checker=jsonschema.FormatChecker())
    req(len({q["id"] for q in f["cases"]})==len(f["cases"]),"Fixture duplicate IDs")
    for q in f["cases"]:
        req(not list(v.iter_errors(q["command"])),"Invalid command fixture "+q["id"])
        req(q["expected"]["effect_count"]==0 and q["oracle_basis"],"Fixture missing no-effect rule or rationale "+q["id"])
    for q in f["source_inventory"].values():req(sha(root/q["path"])==q["sha256"],"Synthetic source identity mismatch")
    # Independent oracle sanity checks only: no simulated application.
    cases={q["id"]:q for q in f["cases"]};d=cases["F07"]["command"]["payload"]
    due=(datetime.date.fromisoformat(d["anchor"])+datetime.timedelta(days=d["offset_days"])).isoformat()
    req(due==cases["F07"]["expected"]["result"]["candidate_due"],"Date calculation oracle")
    for key in ("F20","F21"):
        d=cases[key]["command"]["payload"];delta=(datetime.datetime.fromisoformat(d["as_of"].replace("Z","+00:00"))-datetime.datetime.fromisoformat(d["observed_at"].replace("Z","+00:00"))).total_seconds()
        req((delta<=d["ttl_seconds"])==(cases[key]["expected"]["code"]=="FACT_AVAILABLE"),"TTL oracle "+key)
    for q in load("experiments/economics-fixtures.json")["cases"]:
        req(q["reclaimed_hours"]*q["realized_hourly_contribution"]+q["separately_established_revenue"]-q["recurring_cost"]-q["amortized_setup"]==q["expected_net"],"Economics oracle "+q["id"])
    # Reject duplicate keys at raw parse boundary.
    raw=(root/"experiments/raw-negative.json.txt").read_text()
    try:
        def unique(pairs):
            x={}
            for a,b in pairs:
                if a in x:raise ValueError("duplicate")
                x[a]=b
            return x
        json.loads(raw,object_pairs_hook=unique);req(False,"Raw negative accepted")
    except ValueError:pass
    checked["fixture_commands"]=len(f["cases"]);checked["oracle_sanity_checks"]=6
    bb=load("BLACKBOX.json"); req(bb["skills_specified"]==len(skills) and bb["structured_synthetic_cases"]==len(f["cases"]),"BLACKBOX counts")
    req(len(load("specifications/contracts.json")["modules"])==9,"Contract count")
    req(all(bb[k]==0 for k in ["skills_installed","skills_executed","skills_qualified","application_implementations","application_runs","benchmark_runs","codex_invocations","component_executions","external_communications","existing_barros_repositories_modified"]),"BLACKBOX scope inflated")
    req(bb["independent_acceptance"]=="PENDING","Independent acceptance improperly marked")
    badges=load("receipts/BADGES.json")["results"]
    req(len(badges)==5 and all(q.get("http_status")==200 and q.get("svg") for q in badges),"Badge endpoint not verified")
    req(set(q["url"] for q in badges)==set(re.findall(r'\((https://img\.shields\.io[^)]+)\)',(root/"README.md").read_text())),"Badge URL set")
    checked["badges_verified"]=len(badges)
    # Public content allowlist: no known private repo identities, local paths or likely live credentials.
    scan=[r"(?i)github_pat_[a-z0-9_]{20,}",r"gh[pousr]_[A-Za-z0-9]{20,}",r"-----BEGIN [A-Z ]*PRIVATE KEY-----",r"/workspace/scratch/"]
    # Scan only public deliverable payloads; the validator contains the privacy patterns themselves.
    for rel in sorted(current):
        if rel=="verification/validate_genesis.py":continue
        raw=(root/rel).read_text()
        for pattern in scan:req(not re.search(pattern,raw),"Privacy scan match in "+rel)
    if not args.prepublish:
        local=load("receipts/GENESIS-DOCUMENT-VALIDATION.json");closure=load("receipts/GENESIS-CLOSURE.json")
        req(local.get("result")=="PASS" and local.get("application_runs")==0,"Invalid local receipt")
        req(closure.get("fresh_public_checkout_exact") is True and closure.get("independent_acceptance")=="PENDING" and closure.get("negative_control_rejected") is True,"Invalid closure receipt")
        req(closure.get("manifest_sha256")==sha(root/"verification/file-inventory.json"),"Closure manifest mismatch")
    checked["total_files"]=len(current)
except Exception as e:errors.append(type(e).__name__+": "+str(e))
print(json.dumps({"result":"FAIL" if errors else "PASS","mode":"prepublication" if args.prepublish else "strict","checked":checked,"errors":errors,"application_runs":0},indent=2))
sys.exit(bool(errors))
