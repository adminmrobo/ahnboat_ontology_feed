# Graph Report - repo  (2026-12-23)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 374 nodes · 601 edges · 19 communities (17 shown, 2 thin omitted)
- Extraction: 91% EXTRACTED · 9% INFERRED · 0% AMBIGUOUS · INFERRED: 53 edges (avg confidence: 0.82)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Community 0
- Community 1
- Community 2
- Community 3
- Community 4
- Community 5
- Community 6
- Community 7
- Community 8
- Community 9
- Community 10
- Community 11
- Community 12
- Community 13
- Community 14
- Community 15
- Community 16
- Community 17

## God Nodes (most connected - your core abstractions)
1. `kind_names` - 20 edges
2. `build()` - 18 edges
3. `main()` - 17 edges
4. `relation_names` - 16 edges
5. `main()` - 13 edges
6. `load()` - 13 edges
7. `idx()` - 11 edges
8. `slides()` - 10 edges
9. `render()` - 9 edges
10. `norm()` - 9 edges

## Surprising Connections (you probably didn't know these)
- `main()` --calls--> `sender_of()`  [EXTRACTED]
  scripts/newsletter/send_weekly.py → scripts/newsletter/voices.py
- `render()` --calls--> `hello()`  [EXTRACTED]
  scripts/newsletter/send_weekly.py → scripts/newsletter/voices.py
- `render()` --calls--> `next_of()`  [EXTRACTED]
  scripts/newsletter/send_weekly.py → scripts/newsletter/voices.py
- `idx()` --calls--> `load()`  [EXTRACTED]
  mcp/src/ahnboat_mcp/server.py → mcp/src/ahnboat_mcp/data.py
- `idx()` --calls--> `Index`  [EXTRACTED]
  mcp/src/ahnboat_mcp/server.py → mcp/src/ahnboat_mcp/search.py

## Import Cycles
- None detected.

## Communities (19 total, 2 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.08
Nodes (27): assign_slugs(), build(), channel(), item_xml(), cdata(), clean(), esc(), field_meta() (+19 more)

### Community 1 - "Community 1"
Cohesion: 0.08
Nodes (22): build_topics(), classify(), item_key(), item_url(), load_catalog(), load_updates(), wants(), find_new() (+14 more)

### Community 2 - "Community 2"
Cohesion: 0.12
Nodes (26): attachUI(), draw(), mode(), state(), checkLinks(), copyText(), countShare(), esc() (+18 more)

### Community 3 - "Community 3"
Cohesion: 0.11
Nodes (12): Index, toks(), check_links(), _fields_ok(), find_contents(), get_concept(), idx(), _line() (+4 more)

### Community 4 - "Community 4"
Cohesion: 0.16
Nodes (17): autofill(), blank(), build(), check(), cut(), fit(), n(), fromIdea() (+9 more)

### Community 5 - "Community 5"
Cohesion: 0.10
Nodes (20): RESEND_API_KEY, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL, jobs, send, runs-on, steps, env (+12 more)

### Community 6 - "Community 6"
Cohesion: 0.10
Nodes (19): attribution, base, bytes, records, sha256, url, bytes, records (+11 more)

### Community 7 - "Community 7"
Cohesion: 0.10
Nodes (20): kind_names, Account, Assumption, Axiom, BioAnalogue, Concept, Dataset, Definition (+12 more)

### Community 8 - "Community 8"
Cohesion: 0.11
Nodes (18): concurrency, cancel-in-progress, group, default, description, type, force, name (+10 more)

### Community 9 - "Community 9"
Cohesion: 0.27
Nodes (16): accPct(), b64d(), b64e(), check(), clampInt(), clone(), decode(), encode() (+8 more)

### Community 10 - "Community 10"
Cohesion: 0.12
Nodes (17): runs-on, steps, jobs, build, id, if, name, run (+9 more)

### Community 11 - "Community 11"
Cohesion: 0.12
Nodes (15): concurrency, cancel-in-progress, group, default, description, type, dry_run, name (+7 more)

### Community 12 - "Community 12"
Cohesion: 0.12
Nodes (16): relation_names, bioAnalogueOf, broader, contrastsWith, derivedFrom, evaluatedBy, evaluatedOn, hasLimitation (+8 more)

### Community 13 - "Community 13"
Cohesion: 0.20
Nodes (9): ALLOWED_ORIGINS, cleanList(), confirmMail(), cors(), db, handleSubscribe(), json(), PAGE_URL (+1 more)

### Community 14 - "Community 14"
Cohesion: 0.24
Nodes (6): clearSubs(), face(), go(), setPlay(), show(), start()

### Community 15 - "Community 15"
Cohesion: 0.33
Nodes (6): cache_dir(), _check_schema(), _get(), load(), _log(), _read_jsonl()

### Community 16 - "Community 16"
Cohesion: 0.67
Nodes (3): public.issues, public.subscribers, subscribers_token_idx

## Knowledge Gaps
- **1 isolated node(s):** `ahnboat-mcp`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 166 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `jobs` connect `Community 5` to `Community 11`?**
  _High betweenness centrality (0.053) - this node is a cross-community bridge._
- **Are the 4 inferred relationships involving `main()` (e.g. with `.active()` and `.expire_pending()`) actually correct?**
  _`main()` has 4 INFERRED edges - model-reasoned connections that need verification._
- **What connects `ahnboat-mcp` to the rest of the system?**
  _1 weakly-connected nodes found - possible missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.07910014513788098 - nodes in this community are weakly interconnected._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.07510204081632653 - nodes in this community are weakly interconnected._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.11724137931034483 - nodes in this community are weakly interconnected._
- **Should `Community 3` be split into smaller, more focused modules?**
  _Cohesion score 0.11494252873563218 - nodes in this community are weakly interconnected._