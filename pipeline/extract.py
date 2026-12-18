import os, re, json, sys
ROOT=sys.argv[1]
SKIPDIR=re.compile(r'/(\.(kiro|cursor|agents|codex|gemini|opencode|pi|factory|codebuddy|continue|hermes|mastracode|windsurf|clinerules|trae|qoder|github/skills)|i18n|node_modules|tests?|fixtures|bench|samples?|pi|docs/[a-z]{2}(-[A-Za-z]{2})?)(/|$)')
REPOS={d:d.replace('_','/',1) for d in os.listdir(ROOT)}
def fm(path):
    try: t=open(path,encoding='utf-8',errors='replace').read(20000)
    except Exception: return None,None,''
    m=re.match(r'^﻿?---\s*\n(.*?)\n---',t,re.S)
    name=desc=None
    if m:
        y=m.group(1)
        n=re.search(r'^name:\s*(.+)$',y,re.M); 
        d=re.search(r'^description:\s*(.*)$',y,re.M)
        if n: name=n.group(1).strip().strip('"\'')
        if name in ('>','|','>-','|-','>+','|+',''):
            nl=y[n.end():].lstrip('\n').split('\n')[0].strip()
            name=nl.strip('"\'') or None
        if d:
            v=d.group(1).strip()
            if v in ('|','>','|-','>-',''):
                lines=y[d.end():].split('\n'); out=[]
                for l in lines[1:] if lines and lines[0]=='' else lines:
                    if l.startswith((' ','\t')): out.append(l.strip())
                    elif l.strip()=='' : continue
                    else: break
                v=' '.join(out)
            desc=v.strip().strip('"\'')
        body=t[m.end():]
    else: body=t
    return name,desc,body
def clean(s,n=230):
    s=re.sub(r'\s+',' ',s or '').replace('\\n',' ').strip()
    s=re.sub(r'<example>.*','',s)  # agent descriptions often embed examples
    s=re.sub(r'Examples?:.*','',s).strip()
    return s if len(s)<=n else s[:n-1].rsplit(' ',1)[0]+'…'
items=[]
def excerpt(b,n=2600):
    b=re.sub(r'\n{3,}','\n\n',(b or '').replace('\r','')).strip()
    return b if len(b)<=n else b[:n].rsplit('\n',1)[0]+'\n…'
def add(repo,typ,name,desc,rel,body=''):
    if not name or not desc: return
    items.append(dict(n=name,d=clean(desc),t=typ,r=repo,p=rel,b=excerpt(body)))
for d,repo in REPOS.items():
    base=os.path.join(ROOT,d)
    for dp,dn,fn in os.walk(base):
        rel=dp[len(base):]
        if '/.git' in rel or SKIPDIR.search(rel+'/'): dn[:]=[];continue
        for f in fn:
            fp=os.path.join(dp,f); rp=(rel+'/'+f).lstrip('/')
            if f=='SKILL.md':
                n,ds,bd=fm(fp); add(repo,'Skill',n or os.path.basename(dp),ds,rp,bd)
            elif f.endswith('.agent.md') or (f.endswith('.md') and (os.path.basename(dp)=='agents' or (d.startswith('VoltAgent') and '/categories/' in rel) or (repo=='msitarzewski/agency-agents' and rel.count('/')>=1 and rel.split('/')[1] not in ('integrations','examples','scripts','docs','.github')))) and f.lower() not in ('readme.md','claude.md','agents.md'):
                n,ds,bd=fm(fp)
                if n or f.endswith('.agent.md'): add(repo,'Subagent',n or f.replace('.agent.md',''),ds,rp,bd)
            elif f=='plugin.json' and dp.endswith('.claude-plugin'):
                try: j=json.load(open(fp))
                except Exception: continue
                pd=os.path.dirname(dp); rd=os.path.join(pd,'README.md')
                add(repo,'Plugin',j.get('name'),j.get('description'),os.path.dirname(rel).lstrip('/'),open(rd,errors='replace').read(20000) if os.path.exists(rd) else '')
    if repo=='modelcontextprotocol/servers':
        for s in os.listdir(os.path.join(base,'src')):
            rd=os.path.join(base,'src',s,'README.md')
            if os.path.exists(rd):
                txt=open(rd).read(); paras=[p for p in re.split(r'\n\s*\n',txt) if p.strip() and not p.lstrip().startswith(('#','[','!','<','`','|'))]
                add(repo,'MCP server',s,paras[0] if paras else s,'src/'+s,txt)
MK={}
for d,repo in REPOS.items():
    mp=os.path.join(ROOT,d,'.claude-plugin','marketplace.json')
    try: MK[repo]=json.load(open(mp)).get('name')
    except Exception: pass
for it in items: it['m']=MK.get(it['r'])
# dedupe within repo by (type,name), keep shortest path
best={}
for it in items:
    k=(it['r'],it['t'],it['n'].lower())
    rank=lambda x:(x['p'].startswith('.') and not x['p'].startswith('.claude-plugin'), len(x['p']))
    if k not in best or rank(it)<rank(best[k]): best[k]=it
out=list(best.values())
json.dump(out,open(sys.argv[2],'w'),ensure_ascii=False)
from collections import Counter
print(len(items),len(out)); print(Counter((i['r'],i['t']) for i in out))
