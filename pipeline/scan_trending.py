"""Find new, popular agent / skill repos on GitHub that the catalog doesn't list yet.

GitHub's /trending page is blocked from this environment, so "trending" is approximated with the
search API: repos created in the last 1, 7 and 30 days, sorted by stars, matching agent-skill topics
and keywords, plus all-time top repos for the same topics.

Usage: python3 -I scan_trending.py            (needs gh signed in, and git)
Prints JSON: {"candidates": [{name, stars, created, pushed, desc, window, skills, agents, plugins}], ...}

Repos already in index.html's R array, or listed in scan_skip.json (reviewed and rejected, with a
reason), are left out. Each candidate is inspected with a blob-less, no-checkout clone (file names
only) to count its own SKILL.md files, agents/*.md and plugin.json files, ignoring dot-folders,
tests, fixtures and benchmarks.
"""
import datetime, json, os, re, subprocess, sys, tempfile, time, shutil

HERE = os.path.dirname(os.path.abspath(__file__))
CAT = os.path.dirname(HERE)
SKIP_PATH = os.path.join(HERE, "scan_skip.json")

TERMS = ["topic:agent-skills", "topic:claude-skills", "topic:claude-code-skills", "topic:subagents",
         "topic:claude-code-plugin", "topic:codex-skills", "topic:skills topic:claude-code",
         '"SKILL.md" in:readme', '"agent skills" in:name,description', '"claude code" skills in:name,description']
WINDOWS = [("day", 1, 50), ("week", 7, 200), ("month", 30, 800)]   # (label, days back, min stars)
ALLTIME_MIN = 3000

def gh_search(q, per_page=30):
    for _ in range(4):
        r = subprocess.run(["gh", "api", "-X", "GET", "search/repositories", "-f", "q=" + q, "-f", "sort=stars",
                            "-f", f"per_page={per_page}", "--jq",
                            ".items[]|[.full_name,.stargazers_count,.created_at,.pushed_at,.fork,.archived,(.description//\"\")]"],
                           capture_output=True, text=True)
        if r.returncode == 0:
            return [json.loads(l) for l in r.stdout.splitlines() if l.strip()]
        time.sleep(30)   # search API allows ~30 calls a minute
    return []

def known():
    html = open(os.path.join(CAT, "index.html")).read()
    have = {m.lower() for m in re.findall(r'^ \["([\w.-]+/[\w.-]+)",', html, re.M)}
    skip = json.load(open(SKIP_PATH)) if os.path.exists(SKIP_PATH) else {}
    return have | {k.lower() for k in skip}

IGNORE = re.compile(r"(^|/)(\.[^/]+|tests?|fixtures|bench|benchmarks?|examples?|node_modules|i18n)/")

def inspect(name, work):
    d = os.path.join(work, name.replace("/", "_"))
    r = subprocess.run(["git", "clone", "-q", "--depth", "1", "--filter=blob:none", "--no-checkout",
                        f"https://github.com/{name}.git", d], capture_output=True, text=True, timeout=180)
    if r.returncode:
        return None
    files = subprocess.run(["git", "-C", d, "ls-tree", "-r", "--name-only", "HEAD"], capture_output=True, text=True).stdout.splitlines()
    shutil.rmtree(d, ignore_errors=True)
    own = [f for f in files if not IGNORE.search(f)]
    return {"skills": sum(f.endswith("SKILL.md") for f in own),
            "agents": sum(bool(re.search(r"(^|/)agents/[^/]+\.md$|\.agent\.md$", f)) for f in own),
            "plugins": sum(f.endswith(".claude-plugin/plugin.json") or f == ".claude-plugin/plugin.json" for f in files),
            "files": len(files)}

def main():
    os.chdir(tempfile.gettempdir())
    seen, have, today = {}, known(), datetime.date.today()
    for label, days, min_stars in WINDOWS:
        since = (today - datetime.timedelta(days=days)).isoformat()
        for t in TERMS:
            for n, s, c, p, fork, arch, desc in gh_search(f"{t} created:>={since} stars:>={min_stars}"):
                if n.lower() not in have and not fork and not arch:
                    seen.setdefault(n, dict(name=n, stars=s, created=c[:10], pushed=p[:10], desc=desc[:200], window=label))
            time.sleep(2)
    for t in TERMS:
        for n, s, c, p, fork, arch, desc in gh_search(f"{t} stars:>={ALLTIME_MIN} pushed:>={(today - datetime.timedelta(days=60)).isoformat()}", 50):
            if n.lower() not in have and not fork and not arch:
                seen.setdefault(n, dict(name=n, stars=s, created=c[:10], pushed=p[:10], desc=desc[:200], window="all-time top"))
        time.sleep(2)
    work = tempfile.mkdtemp(prefix="scan-")
    out = []
    try:
        recent = sorted((c for c in seen.values() if c["window"] != "all-time top"), key=lambda x: -x["stars"])[:40]
        top = sorted((c for c in seen.values() if c["window"] == "all-time top"), key=lambda x: -x["stars"])[:40]
        for c in recent + top:
            info = inspect(c["name"], work)
            if info:
                c.update(info); out.append(c)
    finally:
        shutil.rmtree(work, ignore_errors=True)
    print(json.dumps({"candidates": out, "checked": len(seen),
                      "how_to_add": "python3 -I pipeline/add_repos.py rows.tsv, then refresh.py --force",
                      "how_to_skip": "add {\"owner/name\": \"reason\"} to pipeline/scan_skip.json"}, indent=1))

if __name__ == "__main__":
    main()
