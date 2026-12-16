"""Add repos to the catalog.

Usage: python3 -I add_repos.py rows.tsv
rows.tsv: one repo per line, tab-separated: owner/name, category, one-line description, items
  category: official | skills | agents | lists | mcp | hf | tools2 | frameworks | tooling (index.html CATS)
  items: 1 if the repo's own skills/subagents/plugins should be extracted, 0 for repo-list only

Item repos go into refresh.py's ITEM_REPOS and into tag.py's PRI just before alirezarezvani/claude-skills,
so they rank above copy-heavy collections and marketplaces (copies of their items credit them).
Every repo gets a line in index.html's R array (after the last repo of its category) and in repo-list.md
under "Added by the daily scan". Stars and push date come from the GitHub search API. Repos already
present are skipped. Afterwards run refresh.py --force to rebuild.
"""
import json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
CAT = os.path.dirname(HERE)
ANCHOR = "alirezarezvani/claude-skills"

def meta(names):
    out = {}
    for i in range(0, len(names), 10):
        q = "fork:true " + " ".join("repo:" + n for n in names[i:i + 10])
        r = subprocess.run(["gh", "api", "-X", "GET", "search/repositories", "-f", "q=" + q, "--jq",
                            ".items[]|[.full_name,.stargazers_count,.pushed_at,.fork,.archived]"], capture_output=True, text=True)
        for l in r.stdout.splitlines():
            n, s, p, f, a = json.loads(l)
            out[n.lower()] = (n, s, p[:10], f, a)
    return out

def main():
    rows = [l.rstrip("\n").split("\t") for l in open(sys.argv[1]) if l.strip()]
    idx = os.path.join(CAT, "index.html"); h = open(idx).read()
    have = {m.lower() for m in re.findall(r'^ \["([\w.-]+/[\w.-]+)",', h, re.M)}
    rows = [r for r in rows if r[0].lower() not in have]
    if not rows:
        print("nothing new"); return
    m = meta([r[0] for r in rows])
    added, refused = [], []
    for name, cat, desc, items in rows:
        x = m.get(name.lower())
        if not x or x[3] or x[4]:
            refused.append((name, "not found" if not x else "fork or archived")); continue
        name, stars, pushed = x[0], x[1], x[2]
        line = " " + json.dumps([name, cat, stars, pushed, desc, 0], ensure_ascii=False).replace(", ", ",")
        found = list(re.finditer(r'^ \["[^"]+","' + re.escape(cat) + r'",.*\n', h, re.M))
        if not found:
            refused.append((name, "unknown category " + cat)); continue
        last = found[-1]; end = last.end()
        h = h[:end] + line + ",\n" + h[end:] if last.group(0).rstrip().endswith(",") else h[:end - 1] + ",\n" + line + h[end - 1:]
        if items == "1":
            rp = os.path.join(HERE, "refresh.py"); s = open(rp).read()
            s = s.replace(" " + ANCHOR, " " + name + " " + ANCHOR, 1) if (" " + ANCHOR) in s else s.replace(ANCHOR, name + " " + ANCHOR, 1)
            open(rp, "w").write(s)
            tp = os.path.join(HERE, "tag.py"); s = open(tp).read()
            s = s.replace(f"'{ANCHOR}'", f"'{name}','{ANCHOR}'", 1); open(tp, "w").write(s)
        rl = os.path.join(CAT, "repo-list.md"); s = open(rl).read().rstrip("\n")
        if "## Added by the daily scan" not in s:
            s += "\n\n## Added by the daily scan\n"
        s += f"\n- [{name}](https://github.com/{name}) ({stars / 1000:.1f}k stars, pushed {pushed}): {desc}"
        open(rl, "w").write(s + "\n")
        added.append(name)
    open(idx, "w").write(h)
    print(json.dumps({"added": added, "refused": refused}))

if __name__ == "__main__":
    main()
