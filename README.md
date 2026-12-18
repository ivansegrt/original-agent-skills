# original-agent-skills

Searchable catalog of original AI agent skills, subagents and plugins. Updated daily. No forks or copies.

**Open the catalog:** https://ivansegrt.github.io/original-agent-skills/

## The rule: originals only

Every entry comes from the repo where it was first written. Forks, mirrors and copy-paste aggregators are left out. When the same skill or agent shows up in several repos (for example in a plugin marketplace that bundles other people's work), it is credited to the original author's repo, not the marketplace. Two items count as the same only when they share a name *and* their descriptions or contents match, so different skills that happen to share a generic name (like `setup` or `pdf`) each keep their own entry. A repo that later becomes a fork or is archived is flagged in the daily check, not silently kept.

## What's inside

- **9,298 items** from **149 source repos**: 7,495 skills, 1,311 subagents, 484 plugins and 8 MCP servers (as of 17 Dec 2026).
- **[repo-list.md](repo-list.md)**: the plain list of all 225 repos with links, stars and a one-line note each, grouped by category. It also covers useful repos with no items of their own: awesome lists, agent tools, frameworks and learning material.
- **[CHANGELOG.md](CHANGELOG.md)**: every item added to or removed from the catalog, day by day, with a note when an item moved to its original author.
- **[items-by-technology.md](items-by-technology.md)**: every item grouped by technology tag (large file).

## How to use the catalog page

- **Search by task**, in plain words, such as "turn meeting notes into a slide deck" or "review a pull request for security issues". Search blends keyword matching with meaning search: a small sentence model (all-MiniLM-L6-v2) runs right in your browser, so nothing you type is sent anywhere. It downloads about 33 MB the first time you search.
- **Filter** by type (skill, subagent, plugin, MCP server), technology tag and source repo.
- **Open an item** to read its file, see similar items, and copy an install command (`npx degit`, `curl`, or `/plugin` for Claude Code plugins).
- The **Source repos** tab lists every repo with stars and last push date.

## Repo layout

| Path | What it is |
| --- | --- |
| `index.html` | The catalog page (served by GitHub Pages from the repo root) |
| `items.json` | All items: name, type, repo, path, description, tags |
| `CHANGELOG.md` | Items added and removed, by day |
| `details/N.json` | Full text of each item, in shards the page loads on demand |
| `sem/vectors.txt` | Meaning-search vectors, one per item (base64 int8) |
| `pipeline/` | The daily refresh scripts |
| `pipeline/scan_skip.json` | Repos the new-repo scan reviewed and rejected, with the reason |
| `pipeline/model/` | The MiniLM model and onnxruntime-web files, used by the page and by `embed.mjs` |

## How the daily update works

`pipeline/refresh.py` checks every source repo's last push date. If nothing changed, it stops. Otherwise it shallow-clones the repos (Markdown and JSON files only), runs `extract.py` (finds `SKILL.md` files, `agents/*.md`, `*.agent.md` and `.claude-plugin/plugin.json`) and `tag.py` (technology tags and de-duplication), refreshes stars and fork/archived status, runs `embed.mjs` to embed only new or changed items, and adds the day's changes to `CHANGELOG.md`. It runs every morning at 7:42 (Warsaw time).

The same daily run also **looks for new repos**. It reads GitHub's Trending page (daily, weekly and monthly) and `pipeline/scan_trending.py` searches GitHub for the most-starred agent and skill repos, both new ones (created in the last day, week or month) and all-time leaders. Every candidate not yet in the catalog is checked by hand against the originals-only rule. Good ones are added with `pipeline/add_repos.py`. Rejected ones (forks, mirrors, translations, aggregators, archived repos, apps that aren't skill collections) go into `pipeline/scan_skip.json` with the reason, so they aren't reviewed again. On 16 Dec 2026 this scan added 30 skill repos, including Google, Android, Cursor, Salesforce and Jane Street, plus 7 agent tools and lists.

On 16 Dec 2026 every repo with more than 100k stars on GitHub's ai-agents, agents and agent-skills topics was also reviewed. Those not yet listed were added: AutoGPT, n8n, DeepSeek Harness, TradingAgents, Scrapling and Open Design with their own skills, and LangChain, Langflow, Gemini CLI, Open WebUI and CC Switch in the repo list.

```sh
python3 -I pipeline/refresh.py          # needs git, gh (signed in) and Node 18+
python3 -I pipeline/refresh.py --force  # rebuild even if no repo changed
```

## Suggest a repo

Open an issue with the repo link. It must be the original source of its skills or agents, not a fork, mirror or collection of other people's files.

## Topics

agent-skills, claude-code, subagents, mcp, ai-agents, claude-skills, catalog

## Credits

Every skill, subagent and plugin in this catalog belongs to its original author. This project only collects and links to their work. A big thank you to all the authors for sharing it openly. You can find the full list of source repos in [repo-list.md](repo-list.md).

## Suggestions welcome

Know an original repo I missed, found a mistake, or have an idea to make the catalog better? [Open an issue](https://github.com/ivansegrt/original-agent-skills/issues), and I'll take a look.
