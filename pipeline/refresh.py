#!/usr/bin/env python3
"""Weekly refresh of the AI skills and agents catalog.

Usage: python3 -I refresh.py [--force]   (needs git and gh on PATH)
Daily gate: first compares every repo's pushed_at with pipeline/state.json; if nothing was pushed
since the last run it prints {"changed": false} and touches nothing. --force rebuilds anyway.

Steps:
 1. Shallow-clone every repo in ITEM_REPOS into a fresh temp folder.
 2. Run extract.py and tag.py (beside this file) to rebuild items.json.
 3. Refresh stars, last-push date and fork/archived status of every repo in
    index.html's R array via the GitHub search API (gh api works here; gh api repos/... does not).
 4. Regenerate items-by-technology.md and the star counts in repo-list.md.
 5. Prepend the day's added/removed items to CHANGELOG.md.
 6. Print a summary of what changed (items added/removed per repo, repos that became forks/archived).
It also runs embed.mjs (Node, offline: model files are cached in pipeline/model/) to rewrite
sem/vectors.txt (base64), the meaning-search vectors, embedding only new or changed items.
It does NOT publish: after it runs, publish index.html, items.json, sem/vectors.txt and every details/N.json
(served as details/N.json; remove shards that no longer exist) to the artifact, in patch mode.
The meaning-search runtime files are already in the artifact and only change if the model changes:
sem/minilm.mjs, sem/ort.wasm.min.mjs, sem/ort-wasm-simd-threaded.mjs, sem/ort-wasm-simd-threaded.wasm,
sem/vocab.txt and sem/model.txt (= pipeline/model/model_quantized.onnx.b64.txt, the model in base64). page_logic.js is spliced into index.html.
Rules: originals only. A repo that is now a fork or archived is reported, not silently kept.
New repos: add to ITEM_REPOS (if it holds skills/agents) and to the R array in index.html,
and to the PRI list in tag.py.
"""
import time, json, os, re, subprocess, sys, tempfile, collections, datetime

HERE = os.path.dirname(os.path.abspath(__file__))
CAT = os.path.dirname(HERE)  # /mnt/project-files/catalog
ITEM_REPOS = """anthropics/skills anthropics/claude-plugins-official modelcontextprotocol/servers
obra/superpowers mattpocock/skills wshobson/agents VoltAgent/awesome-claude-code-subagents
gamedev-skills/awesome-gamedev-agent-skills Illyism/seo-skills OthmanAdi/planning-with-files Leonxlnx/taste-skill ibelick/skills
mattpocock/cookout msitarzewski/agency-agents nextlevelbuilder/ui-ux-pro-max-skill garrytan/gstack cloudflare/security-audit-skill mvanhorn/last30days-skill coreyhaines31/marketingskills emilkowalski/skills Imbad0202/academic-research-skills obsidianmd/obsidian-skills phuryn/pm-skills google/elephant-goldfish-model op7418/guizang-ppt-skill Vincentwei1021/video-shotcraft elementalsouls/Claude-BugHunter JimLiu/baoyu-skills Yuan1z0825/nature-skills KKKKhazix/khazix-skills alchaincyf/nuwa-skill alchaincyf/huashu-design lemomo-ai/lemo-opuscar latent-spaces/brag titanwings/distilly
coreyhaines31/makerskills garrytan/gbrain garrytan/gskills phuryn/product-engineering phuryn/work-humanizer anthropics/knowledge-work-plugins anthropics/claude-for-legal hardikpandya/stop-slop duckdb/duckdb-skills Parcha-ai/parcha-skills LearnPrompt/awesome-seedance
nateherkai/scroll-craft RinDig/icm-architect heygen-com/hyperframes nateherkai/herk-edit-kit
huggingface/skills huggingface/pwc-cli huggingface/transformers-to-mlx huggingface/hf-mcp-server
anthropics/financial-services openai/plugins
addyosmani/agent-skills DietrichGebert/ponytail JuliusBrussee/caveman pbakaus/impeccable HKUDS/CLI-Anything K-Dense-AI/scientific-agent-skills mukul975/Anthropic-Cybersecurity-Skills zhaoxuya520/reverse-skill humanlayer/skills blader/humanizer ayghri/i-have-adhd cathrynlavery/diagram-design tt-a1i/archify virgiliojr94/book-to-skill jakubkrehel/make-interfaces-feel-better JetBrains/go-modern-guidelines remotion-dev/remotion Graphify-Labs/graphify Panniantong/Agent-Reach DeadInternetStudios/100x-engineer-skill xikhar/papercraft xikhar/pixelcore doorlessai/explainer-video scrolltide/ai-studio-skill Moh4696/inkworks-skill Jaksenc/icon-design JamesDimachkie/make-the-film maobao-ai/banana3-25d-parallax papapitufo/atlas erkamyaman/safe-anything erkamyaman/rea-games EL4CTEO/fast-anything gogoymh/ontology-anything sybil-solutions/skill-distill forguse/ref-to-pptx-skill wrong-nebula/sculta openartifactsai/open-artifacts clipy-recorder/clipy KnowifyLab/Understand-Anything AgriciDaniel/claude-seo vercel-labs/agent-skills Nutlope/hallmark googleworkspace/cli iOfficeAI/OfficeCLI teng-lin/notebooklm-py code-yeongyu/oh-my-openagent career-ops-hq/career-ops alibaba/open-code-review hugohe3/ppt-master usestrix/strix citrolabs/ego-lite blotato/contentskills fahniazz/claude-shorts-skills SamuelZ12/research-sources TiElixir/blender-anything Intelfy-Co/virality-skills kunchenguid/reav CharlieDreemur/Anyone3D amElnagdy/design-hillclimb shino369/live2d-from-image maobao-ai/banana3-3d-poster cayden970207/nb3-pixel-scene-craft ZeeMaicee/project-blueprint ndragun92/gamedev-craft danielwh2/ply2d nexu-io/opentv liliMozi/pathfinder ycwdjb599-hub/anime-character-studio vbc-official/vn-tmdt-compliance IdentityCop/car-negotiation-skill microsoft/SkillOpt muratcankoylan/Agent-Skills-for-Context-Engineering larksuite/cli backnotprop/plannotator OrchestratorInc/agent-orchestrator yusufkaraaslan/Skill_Seekers genspark-ai/genoffice jakubkrehel/skills patch-gg/pixelfx Ryze-AI-Adgent/open-seo-mcp-claude-skills zubair-trabzada/geo-seo-claude doorlessai/stickman-video-director chuspeeism/dashi-ppt-skill AgriciDaniel/claude-ads nicobailon/visual-explainer Agents365-ai/drawio-skill tradermonty/claude-trading-skills rehan-remade/universal-modder Gentleman-Programming/gentle-ai remotion-dev/skills kaankiziltug/logo-design-skill tryatlas/atlas SimoneAvogadro/android-reverse-engineering-skill alchaincyf/huashu-art-motion tigerless-labs/autoharness op7418/guizang-social-card-skill haydenschmitty/floorplan eternityspring/shuohao-skills htdt/godogen walidboulanouar/agent-aware walidboulanouar/loop-engineering walidboulanouar/define-done walidboulanouar/pin-guard walidboulanouar/telemetry-guard walidboulanouar/vault-organizer walidboulanouar/anti-ai-slop walidboulanouar/n8n-claude-code-template walidboulanouar/jev-agent-kit walidboulanouar/marches-du-maroc-mcp DeadInternetStudios/unslop-godot Atharvsinh-codez/REA-Web 1314521gjy/engine-tuning-kit DanteboIz420/immersive-section-skill andyhuo520/ink-in-motion jiajinchen211320-alt/muse-hot-dance-director Newzil-git/3DWorldBuilding.skill JuneYaooo/rea-video tw93/Waza QingYunA/answer-me-with-html s1dashu/ip-as-logo-skill SawyerHood/dev-browser sergebulaev/linkedin-skills browser-act/skills Q00/ouroboros Appllama/appllama-skills zenstory-ai/drama-skills Manavarya09/design-extract jangviktor-web/nihaixia plannotator/effective-html nowork-studio/notfair-plugin samber/cc-skills-golang nyldn/claude-octopus gotalab/cc-sdd alchaincyf/huashu-motion Owl-Listener/designer-skills himself65/finance-skills wondelai/skills oil-oil/oil-motion zilliztech/memsearch Bndrwe/bob kangarooking/cangjie-skill AlphaGBM/skills cocoindex-io/cocoindex-code tonyzedginidze/svgdiagram xiaoguo123456/qc-meteo DrHazemAli/well-architected Correr-Zhou/code2image-master JLSteenwyk/iris guojinchuan22-glitch/advisor-writing 37800556-boop/product-story-skill EverMind-AI/EverOS Leonxlnx/cinetic qybaihe/skyphone systoai-design/astra-animation Bndrwe/andrewframes Return7-T/hd2d-world-builder Motionsites-AI/walk-in-skill chen9965/skillblock nocodehack/animation-engine YILING0013/character-rig-craft nyosegawa/muse-talk aktor-lab/weight-xray arthcc/agente-de-vagas AIScientists-Dev/academic-humanizer HyunSeob/droidpod atharvamhaske/viral-hook-launch aminulzisan/kinetic-reel-editor CaoGongce02/insight-research-skills 0xkernveil/BloodDB NVlabs/nanolize adaptyteam/paywall-expert aimrdy/dotta-experiments glm02/arbre-genealogique zkilxx/bawan-muse-companion justianbuilds/OpenPersonGS HKUDS/Vibe-Trading 0x0funky/agent-sprite-forge HKUDS/nanobot HKUDS/Game-Anything HKUDS/ViMax HKUDS/AI-Trader HKUDS/DeepCode HKUDS/ClawTeam Motionsites-AI/cinematic-scroll gokayfem/conceptual-smooth-rigging Serion89/gamedev Aaryan6/ai-video-library cayden970207/nb3-pixel-craft hungphamwp/bo-anh-dien-anh-ai bikinmotion/bloodmotion lishanglong90/koubou-video-edit typeu910722-gife/nvidia-simready-3d TeacherXuAI/room-planner-3d fournarin/claymation lonely-dance-lab/viral-topic-distill samyin999/busy-clawd farrashaykar/not-just-x boraiks/illustrate nuyoah-ai-works/kling45-anime-director starl3xx/ethical-genealogy-agent-kit ESRHENG/ai-science-studio conorbronsdon/avoid-ai-writing rileycx/better-microcopy anomalyco/bleed lusor-ai/phone-cli Muurrphy/digitize-home frankchu91/elemental-agent-skills una/unslop-ui ghostayame/data-broker-opt-out-skill ihong-he/ai-couple-space kkmookhey/outpace DeadInternetStudios/wet-pixels LeoBernazzoli/co-op xraymemory/shrooms.md sanskarprajapati/claude-2D-animation sanskarprajapati/free-heygen-avatar f/face-3d-skill codesiddhant/3d-animator-lite erkamyaman/rust-anything yasirnoori/unslop-dashboard sunmodza/picgrep dhh/hctl xiao-saku/xsaku-astra63-modeling lutfur-rahman-build/ai-talking-head-reel-editor PestoPost/claude-marketing-skills dososo/blcaptain-book-pages alirezarezvani/claude-skills
google/skills android/skills google-labs-code/stitch-skills forcedotcom/sf-skills janestreet/agent_skills Donchitos/Claude-Code-Game-Studios EL4CTEO/blender-skills kajisho5/ffmpeg-skill MengTo/Skills ConardLi/garden-skills Jeffallan/claude-skills Orchestra-Research/AI-Research-SKILLs wanshuiyin/Auto-claude-code-research-in-sleep deanpeters/Product-Manager-Skills ljagiello/ctf-skills Ryze-AI-Adgent/marketing-engineering-skills scenario-labs/skills t3dotgg/tstack backnotprop/pstack revfactory/harness heydamir/unslop nidhinjs/prompt-master wheresryan22/anatomy HKUSTDial/Supervisor-Skills zenstory-ai/oh-story benjitaylor/skills rebelytics/one-skill-to-rule-them-all ScrapeCreators/social-media-research-skills alchaincyf/darwin-skill
Significant-Gravitas/AutoGPT n8n-io/n8n deepseek-ai/deepseek-harness TauricResearch/TradingAgents D4Vinci/Scrapling
affaan-m/ECC github/awesome-copilot cursor/plugins nexu-io/open-design""".split()

def clone(r, d):
    """Sparse, blob-less shallow clone: only *.md and *.json files, which is all extract.py reads."""
    res = run(["git", "clone", "-q", "--depth", "1", "--filter=blob:none", "--sparse", f"https://github.com/{r}.git", d], timeout=300)
    if res.returncode == 0:
        res = run(["git", "-C", d, "sparse-checkout", "set", "--no-cone", "*.md", "*.json"], timeout=300)
    if res.returncode:
        CLONE_ERRORS[r] = (res.stderr or res.stdout).strip()[-300:]
    return res.returncode == 0

CLONE_ERRORS = {}

def run(cmd, **kw):
    return subprocess.run(cmd, capture_output=True, text=True, **kw)

def fetch_meta(names):
    meta = {}
    for i in range(0, len(names), 10):
        q = "fork:true " + " ".join("repo:" + n for n in names[i:i+10])
        for attempt in range(4):  # the search API allows ~30 calls a minute; back off on a refusal
            res = run(["gh", "api", "-X", "GET", "search/repositories", "-f", "q=" + q, "-f", "per_page=50",
                       "--jq", ".items[]|[.full_name,.stargazers_count,.pushed_at,.fork,.archived]"])
            if res.returncode == 0:
                break
            time.sleep(30)
        for line in res.stdout.splitlines():
            try:
                fn, st, d, fk, ar = json.loads(line); meta[fn.lower()] = (st, d, fk, ar)
            except Exception:
                pass
    return meta

def main():
    force = "--force" in sys.argv
    state_path = os.path.join(HERE, "state.json")
    state = json.load(open(state_path)) if os.path.exists(state_path) else {}
    html0 = open(os.path.join(CAT, "index.html")).read()
    all_names = sorted({r for r in re.findall(r'^ \["([\w.-]+/[\w.-]+)",', html0, re.M)} | set(ITEM_REPOS))
    meta_full = fetch_meta(all_names)
    changed = sorted(n for n in all_names if n.lower() in meta_full and state.get(n) != meta_full[n.lower()][1])
    if not changed and not force:
        print(json.dumps({"changed": False, "repos_checked": len(all_names), "metadata_found": len(meta_full)}))
        return
    # old work folders fill the session's disk allowance and make every clone fail: clear them first
    import glob, shutil, atexit
    for old_work in glob.glob(os.path.join(tempfile.gettempdir(), "catalog-*")):
        shutil.rmtree(old_work, ignore_errors=True)
    work = tempfile.mkdtemp(prefix="catalog-")
    os.chdir(work)  # git clones failed when started from the network-mounted project folder
    atexit.register(shutil.rmtree, work, True)
    repos = os.path.join(work, "repos"); os.makedirs(repos)
    from concurrent.futures import ThreadPoolExecutor
    def one(r):
        d = os.path.join(repos, r.replace("/", "_", 1))
        for _ in range(2):
            try:
                if clone(r, d):
                    return None
            except subprocess.TimeoutExpired:
                pass
            run(["rm", "-rf", d])
        return r
    with ThreadPoolExecutor(6) as ex:
        failed = [r for r in ex.map(one, ITEM_REPOS) if r]
    if len(failed) > len(ITEM_REPOS) // 2:
        sys.exit(f"Too many clones failed ({failed}); nothing changed. First error: {next(iter(CLONE_ERRORS.values()), '?')}")

    old_path = os.path.join(CAT, "items.json")
    old = json.load(open(old_path)) if os.path.exists(old_path) else []
    raw = os.path.join(work, "raw.json"); new_path = os.path.join(work, "items.json")
    r1 = run([sys.executable, "-I", os.path.join(HERE, "extract.py"), repos, raw])
    r2 = run([sys.executable, "-I", os.path.join(HERE, "tag.py"), raw, new_path])
    if os.environ.get("CATALOG_KEEP_RAW"):
        shutil.copy(raw, os.environ["CATALOG_KEEP_RAW"])
    if r1.returncode or r2.returncode:
        sys.exit("extract/tag failed:\n" + r1.stderr + r2.stderr)
    new = json.load(open(new_path))
    # keep the previous items of repos whose clone failed, so a network blip doesn't delete them
    if failed:
        new += [i for i in old if i["r"] in failed]
    key = lambda i: (i["r"], i["t"], i["n"])
    ok, nk = {key(i) for i in old}, {key(i) for i in new}
    added = collections.Counter(k[0] for k in nk - ok)
    removed = collections.Counter(k[0] for k in ok - nk)
    added_names = sorted(nk - ok)[:25]
    removed_names = sorted(ok - nk)

    # refresh repo metadata in index.html
    idx = os.path.join(CAT, "index.html"); html = open(idx).read()
    rows = re.findall(r'^ \["([\w.-]+/[\w.-]+)","(\w+)",(\d+),"([\d-]+)",', html, re.M)
    names = [r[0] for r in rows]
    meta = {k: (v[0], v[1][:10], v[2], v[3]) for k, v in meta_full.items()}
    flagged, missing = [], []
    for n, c, s, d in rows:
        m = meta.get(n.lower())
        if not m:
            missing.append(n); continue
        html = html.replace(f' ["{n}","{c}",{s},"{d}",', f' ["{n}","{c}",{m[0]},"{m[1]}",', 1)
        if m[2] or m[3]:
            flagged.append(f"{n} ({'fork' if m[2] else 'archived'})")
    today = datetime.date.today()
    html = re.sub(r"Pulled from inside \d+ original GitHub repos on [\w ]+?\.",
                  f"Pulled from inside {len({i['r'] for i in new})} original GitHub repos on {today.day} {today:%b %Y}.", html)
    html = re.sub(r"All \d+ repos", f"All {len({i['r'] for i in new})} repos", html)
    open(idx, "w").write(html)
    # split content previews into details/NN.json shards (loaded on demand by the page)
    new.sort(key=lambda i: i["n"].lower())
    det = os.path.join(CAT, "details"); os.makedirs(det, exist_ok=True)
    for f in os.listdir(det):
        os.remove(os.path.join(det, f))
    SH = 250
    for k in range(0, len(new), SH):
        json.dump([x.get("b", "") for x in new[k:k+SH]], open(os.path.join(det, f"{k//SH}.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    for x in new:
        x.pop("b", None)
    json.dump(new, open(old_path, "w"), ensure_ascii=False, separators=(",", ":"))
    emb = run(["node", os.path.join(HERE, "embed.mjs")], timeout=1800)
    embed_result = emb.stdout.strip() if emb.returncode == 0 else "FAILED: " + (emb.stderr or emb.stdout)[-500:]

    # md lists
    by = collections.defaultdict(list)
    for x in new:
        for g in x["g"]:
            by[g].append(x)
    o = ["# Skills, subagents and plugins by technology", "",
         f"{len(new)} items from {len({i['r'] for i in new})} original GitHub repos, read on {today.isoformat()}. An item can appear under several technologies.", ""]
    for g in sorted(by):
        o += [f"## {g} ({len(by[g])})", ""]
        for x in sorted(by[g], key=lambda x: x["n"].lower()):
            u = f"https://github.com/{x['r']}" + (f"/{x['u']}" if x["u"] else "")
            o.append(f"- [{x['n']}]({u}) ({x['t']}, {x['r']}): {x['d']}")
        o.append("")
    open(os.path.join(CAT, "items-by-technology.md"), "w").write("\n".join(o))
    rl = os.path.join(CAT, "repo-list.md")
    if os.path.exists(rl):
        md = open(rl).read()
        for n, (s, d, _, _) in ((n, meta[n.lower()]) for n in names if n.lower() in meta):
            md = re.sub(rf"(\[{re.escape(n)}\]\(https://github.com/{re.escape(n)}\) \()[\d.]+k stars, pushed [\d-]+",
                        lambda mm: f"{mm.group(1)}{s/1000:.1f}k stars, pushed {d}", md)
        md = re.sub(r"GitHub API, [\w ]+\d{4}\.", f"GitHub API, {today.day} {today:%b %Y}.", md)
        open(rl, "w").write(md)

    # CHANGELOG.md: newest day first, every added and removed item by name
    if nk != ok:
        link = {key(i): f"https://github.com/{i['r']}" + (f"/{i['u']}" if i.get("u") else "") for i in old + new}
        fmt = lambda k: f"- [{k[2]}]({link[k]}) ({k[1]}, {k[0]})"
        now_by = {(i["t"], i["n"].lower()): i["r"] for i in new}
        try:  # items found in each repo before same-name merging
            in_raw = {(i["r"], i["t"], i["n"].lower()) for i in json.load(open(raw))}
        except Exception:
            in_raw = set()
        def gone(k):
            r2 = now_by.get((k[1], k[2].lower()))
            if r2 and r2 != k[0] and (k[0], k[1], k[2].lower()) in in_raw:
                return f"- {k[2]} ({k[1]}): still in [{k[0]}](https://github.com/{k[0]}), but now listed under [{r2}](https://github.com/{r2}), the higher-ranked source with the same name"
            return f"- {k[2]} ({k[1]}, [{k[0]}](https://github.com/{k[0]})), no longer in the repo"
        sec = [f"## {today.isoformat()}", "", f"{len(old)} → {len(new)} items.", ""]
        if nk - ok:
            sec += [f"### Added ({len(nk - ok)})", ""] + [fmt(k) for k in sorted(nk - ok)] + [""]
        if ok - nk:
            sec += [f"### Removed ({len(ok - nk)})", ""] + [gone(k) for k in removed_names] + [""]
        cl = os.path.join(CAT, "CHANGELOG.md")
        head = "# Catalog changelog\n\nSkills, subagents and plugins added to or removed from the catalog by the daily check. Newest first.\n\n"
        body = open(cl).read().split("\n## ", 1) if os.path.exists(cl) else ["", ""]
        rest = ("## " + body[1]) if len(body) > 1 and body[1] else ""
        runs = len(re.findall(rf"^## {today.isoformat()}\b", rest, re.M))  # a later run the same day gets its own section
        if runs:
            sec[0] = f"## {today.isoformat()} (update {runs + 1})"
        open(cl, "w").write(head + "\n".join(sec) + "\n" + rest)
    json.dump({n: meta_full[n.lower()][1] for n in all_names if n.lower() in meta_full}, open(state_path, "w"), indent=1)
    print(json.dumps({"changed": True, "repos_pushed_since_last_run": changed, "items_before": len(old), "items_after": len(new),
                      "added_by_repo": dict(added), "removed_by_repo": dict(removed),
                      "added": [f"{t} {n} ({r})" for r, t, n in sorted(nk - ok)][:60],
                      "removed": [f"{t} {n} ({r})" for r, t, n in removed_names][:60],
                      "clone_failed_kept_old": failed, "now_fork_or_archived": flagged,
                      "metadata_not_found": missing, "embed": embed_result,
                      "publish": "index.html, items.json, sem/vectors.txt and every details/N.json (patch mode; keep the other sem/* files)"}, indent=1))

if __name__ == "__main__":
    main()
