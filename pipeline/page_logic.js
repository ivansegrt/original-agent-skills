const esc=s=>String(s??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
const k=s=>s>=1000?(s/1000).toFixed(s>=100000?0:1)+"k":String(s);
const $=id=>document.getElementById(id);
const STARS=Object.fromEntries(R.map(r=>[r.n,r]));
let ITEMS=[],st={q:"",types:new Set(),tags:new Set(),repo:"",n:60,sort:"rel"},open0=new Set(["Languages & frameworks"]);
try{const s=JSON.parse(localStorage.getItem("cat-open")||"null");if(s)open0=new Set(s)}catch(e){}

/* ---- task search: tokens, light stemming, synonyms, BM25 over name, tags, description ---- */
const STOP=new Set("a an and are as at be by can do for from get help how i in into is it its me my need of on or our out please app apps thing stuff some that the this to up use using want we what when with without you your make makes making build create new good better".split(" "));
const stem=w=>w.length>4?w.replace(/(ing|ers|er|ed|es|s|ly)$/,""):w;
const tok=s=>String(s).toLowerCase().replace(/[^a-z0-9#+.]+/g," ").split(" ").map(w=>w.replace(/^\.+|\.+$/g,"")).filter(w=>w&&!STOP.has(w)).map(stem);
const SYN=[
 ["fast faster speed slow quick perf","performance optimiz latency profil bottleneck web vital cache"],
 ["bug broken crash error fix fail","debug root cause troubleshoot error diagnos"],
 ["test tests testing","test tdd qa e2e unit playwright jest pytest"],
 ["review pr pull","review code quality pull request"],
 ["clean messy refactor legacy","refactor clean code simplif modernization tech debt"],
 ["secure security hack vulnerable safe","security vulnerab owasp audit threat pentest"],
 ["deploy ship release host","deploy ci/cd release pipeline github actions vercel"],
 ["docker container","docker container kubernetes"],
 ["k8s kubernetes cluster","kubernetes helm k8s"],
 ["cloud aws amazon","aws lambda s3 cloudformation"],
 ["azure microsoft","azure bicep"],
 ["database db sql query postgres mysql","database sql postgres query schema migration index"],
 ["data analytics dashboard chart","data analytic dashboard visualiz chart pandas"],
 ["ml model train fine-tune finetune","machine learning train fine-tun model dataset huggingface"],
 ["llm prompt ai chatbot rag","llm prompt rag embedding ai"],
 ["agent agents subagent orchestrate","agent subagent orchestrat multi-agent"],
 ["memory context remember token","memory context token window"],
 ["doc docs documentation readme","documentation readme docs"],
 ["pdf word docx pptx slides excel spreadsheet presentation","pdf docx pptx xlsx slides spreadsheet presentation document"],
 ["diagram architecture chart flow","diagram architecture mermaid"],
 ["design ui ux look pretty beautiful polish","design ui ux interface visual typography polish"],
 ["website landing page site","website landing page frontend html css"],
 ["css style styling tailwind","css tailwind style"],
 ["react next nextjs","react next.js jsx component"],
 ["vue nuxt angular svelte","vue nuxt angular svelte"],
 ["python django fastapi flask","python django fastapi flask"],
 ["node javascript js typescript ts","typescript javascript node"],
 ["go golang","go golang"],["rust cargo","rust cargo"],["java kotlin spring","java kotlin spring"],
 ["c# .net dotnet csharp","c# .net dotnet"],["php laravel wordpress","php laravel wordpress"],["ruby rails","ruby rails"],
 ["ios swift iphone","ios swift swiftui"],["android mobile app flutter","android mobile flutter react native"],
 ["api backend server endpoint","api backend rest graphql endpoint"],
 ["git commit branch merge","git commit branch merge"],
 ["github actions ci","github actions ci workflow"],
 ["seo google ranking search engine","seo search engine keyword ranking"],
 ["marketing ads social growth","marketing ads social media campaign growth"],
 ["write writing blog article copy email","writing blog article copy content email"],
 ["video youtube reel shorts edit","video youtube edit caption reel"],
 ["game games unity godot unreal","game godot unity unreal"],
 ["plan planning spec requirements idea","plan spec requirement brainstorm prd"],
 ["money finance invoice accounting stock invest","finance accounting invoice invest"],
 ["science biology chemistry research paper","science biology chemistry research paper"],
 ["mcp tool tools connect integration","mcp server tool integration"],
 ["hugging face hf transformers","hugging face hf transformers gradio"],
 ["scrape crawl web browse browser","scrape crawl browser web playwright"],
 ["accessibility a11y screen reader","accessibility a11y aria wcag"],
 ["i18n translate translation language","i18n translat locali"],
 ["email mail","email smtp sendgrid"]
].map(([a,b])=>[tok(a),tok(b)]);
const expand=q=>{const base=tok(q),w=new Map();base.forEach(t=>w.set(t,1));
 for(const[a,b]of SYN)if(base.some(t=>a.includes(t)))b.forEach(t=>{if(!w.has(t))w.set(t,.45)});return w};
let IDX=null;
const buildIdx=()=>{const df=new Map();let tot=0;
 for(const i of ITEMS){const f=new Map(),add=(s,wt)=>{for(const t of tok(s))f.set(t,(f.get(t)||0)+wt)};
  add(i.n.replace(/[-_]/g," "),3);add(i.g.join(" "),2);add(i.d,1);i._f=f;let L=0;for(const v of f.values())L+=v;i._L=L;tot+=L;for(const t of f.keys())df.set(t,(df.get(t)||0)+1)}
 IDX={df,avg:tot/ITEMS.length,N:ITEMS.length}};
const score=(i,w)=>{let s=0;const{df,avg,N}=IDX;for(const[t,wt]of w){let tf=i._f.get(t)||0;
  if(!tf&&t.length>3)for(const[u,v]of i._f)if(u.startsWith(t)){tf=v*.7;break}
  if(!tf)continue;const n=df.get(t)||1,idf=Math.log(1+(N-n+.5)/(n+.5));s+=wt*idf*tf*2.2/(tf+1.2*(.25+.75*i._L/avg))}return s};

const match=(i,skip)=>{
 if(skip!=="type"&&st.types.size&&!st.types.has(i.t))return false;
 if(st.repo&&i.r!==st.repo)return false;
 for(const t of st.tags)if(!i.g.includes(t))return false;
 return true};
const concepts=q=>tok(q).map(t=>{const s=new Set([t]);for(const[a,b]of SYN)if(a.includes(t))b.forEach(x=>s.add(x));return[...s]});
const hasTok=(i,t)=>i._f.has(t)||(t.length>3&&[...i._f.keys()].some(u=>u.startsWith(t)));
/* ---- meaning search: all-MiniLM-L6-v2 query vectors (sem/*, run in the browser) blended with BM25 ---- */
const SEM={V:null,NR:null,emb:null,state:"",got:0,cos:new Map()};
const semStatus=t=>{SEM.state=t;const e=$("semst");if(e)e.textContent=t};
const unb64=t=>{t=t.trim();if(Uint8Array.fromBase64)return Uint8Array.fromBase64(t);const s=atob(t),o=new Uint8Array(s.length);for(let i=0;i<s.length;i++)o[i]=s.charCodeAt(i);return o};
const loadVecs=async()=>{try{const r=await fetch("sem/vectors.txt");if(!r.ok)return;const u=unb64(await r.text()),b=new Int8Array(u.buffer,u.byteOffset,u.length);if(b.length!==ITEMS.length*384)return;
 const NR=new Float32Array(ITEMS.length);for(let j=0;j<ITEMS.length;j++){let s=0;for(let d=j*384;d<j*384+384;d++)s+=b[d]*b[d];NR[j]=Math.sqrt(s)||1}SEM.V=b;SEM.NR=NR}catch(e){}};
const getBuf=async(u,total)=>{const r=await fetch(u);if(!r.ok)throw new Error(u);const rd=r.body.getReader(),parts=[];let n=0;
 for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;SEM.got+=value.length;semStatus(`Loading meaning search… ${Math.round(SEM.got/1048576)} of ${total} MB`)}
 const out=new Uint8Array(n);let o=0;for(const p of parts){out.set(p,o);o+=p.length}return out};
let semP=null;
const ensureSem=()=>semP||(semP=(async()=>{try{
  if(!SEM.V)await loadVecs();if(!SEM.V)throw new Error("no vectors");
  const base=new URL("sem/",location.href).href,mod=await import(base+"minilm.mjs");
  const [wasm,model,vocab]=await Promise.all([getBuf("sem/ort-wasm-simd-threaded.wasm",42),getBuf("sem/model.txt",42).then(b=>unb64(new TextDecoder().decode(b))),fetch("sem/vocab.txt").then(r=>r.text())]);
  SEM.emb=await mod.loadEmbedder({model,vocab,wasmBinary:wasm.buffer,wasmPaths:base});
  semStatus("Meaning search on");if(st.q)semQuery(st.q);
 }catch(e){semStatus("Keyword search only (meaning search could not load)")}})());
const semQuery=async q=>{if(!SEM.emb||SEM.cos.has(q))return;SEM.cos.set(q,null);
 try{const[v]=await SEM.emb([q]),V=SEM.V,N=ITEMS.length,c=new Float32Array(N);
  for(let j=0;j<N;j++){let s=0;const o=j*384;for(let d=0;d<384;d++)s+=V[o+d]*v[d];c[j]=s/SEM.NR[j]}
  const srt=[...c].sort((a,b)=>b-a);SEM.cos.set(q,{c,top:srt[0],fl:Math.max(.12,srt[Math.min(199,N-1)])});if(st.q===q){const n=st.n;draw();st.n=n}}catch(e){SEM.cos.delete(q)}};
const results=skip=>{const base=ITEMS.filter(i=>match(i,skip));if(!st.q)return base;
 const w=expand(st.q);const cs=concepts(st.q);
 const out=[];if(w.size)for(const i of base){let s=score(i,w);if(s>0){const cov=cs.filter(c=>c.some(t=>hasTok(i,t))).length/cs.length;i._s=s*(.25+1.75*cov*cov);out.push(i)}}
 const sm=SEM.cos.get(st.q);if(!sm){if(SEM.emb)semQuery(st.q);else if(st.q.length>2)ensureSem();return w.size?out:base}
 /* blend: keyword score scaled to its best hit, meaning score scaled between the 200th and the best item;
    the meaning side counts for less when even the best item is a weak match */
 const{c,top,fl}=sm,mx=Math.max(1e-9,...out.map(i=>i._s)),ws=Math.min(.5,Math.max(.2,(top-.25)/.2)),inn=new Set(out),thr=Math.max(.3,top-.12);
 for(const i of base)if(!inn.has(i)&&c[i._i]>=thr){i._s=0;out.push(i)}
 for(const i of out){const m=Math.max(0,(c[i._i]-fl)/(top-fl));i._s=(1-ws)*i._s/mx+ws*m*m}
 return out};
const drawTypes=()=>{const base=results("type");$("types").innerHTML=TYPES.map(([t,c,l])=>`<button class="ty" data-t="${t}" aria-pressed="${st.types.has(t)}"><i style="background:var(${c})"></i>${l} <b>${base.filter(i=>i.t===t).length}</b></button>`).join("")};
const drawSide=rows=>{
 const cnt={};for(const i of rows)for(const g of i.g)cnt[g]=(cnt[g]||0)+1;
 const mx=Math.max(1,...Object.values(cnt));
 const repos=[...new Set(ITEMS.map(i=>i.r))].sort((a,b)=>a.localeCompare(b));
 $("side").innerHTML=GROUPS.map(([g,ts])=>`<details data-g="${esc(g)}"${open0.has(g)?" open":""}><summary>${esc(g)}</summary>${ts.map(t=>{const c=cnt[t]||0,on=st.tags.has(t);return `<button class="f" data-tag="${esc(t)}" aria-pressed="${on}"${!c&&!on?" disabled":""}><em style="width:${(c/mx*100).toFixed(1)}%"></em><span>${esc(t)}</span><b>${c}</b></button>`}).join("")}</details>`).join("")+
 `<details open><summary>Source repo</summary><select id="repo" aria-label="Source repo"><option value="">All ${repos.length} repos</option>${repos.map(r=>`<option${r===st.repo?" selected":""}>${esc(r)}</option>`).join("")}</select></details>`;
};
const item=i=>{const ty=TYPES.find(t=>t[0]===i.t);return `<article class="it" style="--c:var(${ty[1]})"><h3><button class="open" data-i="${i._i}">${esc(i.n)}</button><span class="kind">${esc(i.t)}</span></h3><div class="src">${esc(i.r)}${STARS[i.r]?" · "+k(STARS[i.r].s)+" stars":""}${i.also.length?" · also in "+i.also.map(esc).join(", "):""}</div><p>${esc(i.d)}</p><div class="tags">${i.g.map(g=>`<button class="tg" data-tag="${esc(g)}">${esc(g)}</button>`).join("")}</div></article>`};
const draw=()=>{
 let rows=results();
 if(st.q&&st.sort==="rel")rows.sort((a,b)=>b._s-a._s);
 else if(st.sort==="stars"||(!st.q&&st.sort==="rel"))rows.sort((a,b)=>((STARS[b.r]?.s||0)-(STARS[a.r]?.s||0))||a._i-b._i);
 else rows.sort((a,b)=>a._i-b._i);
 drawTypes();drawSide(rows);
 $("count").textContent=rows.length.toLocaleString()+(rows.length===1?" result":" results")+(st.q&&st.sort==="rel"?", best matches first":"");$("semst").textContent=SEM.state;
 $("active").innerHTML=[...st.types].map(t=>`<button class="pill" data-rmt="${esc(t)}">${esc(t)} ✕</button>`).join("")+[...st.tags].map(t=>`<button class="pill" data-rm="${esc(t)}">${esc(t)} ✕</button>`).join("")+(st.repo?`<button class="pill" data-rmr="1">${esc(st.repo)} ✕</button>`:"")+((st.types.size||st.tags.size||st.repo||st.q)?'<button class="clear" id="clr">Clear all</button>':"");
 $("res").innerHTML=rows.length?rows.slice(0,st.n).map(item).join(""):'<div class="empty">Nothing matches. Try other words, or remove a filter.</div>';
 $("more").hidden=rows.length<=st.n;$("more").textContent=`Show more (${(rows.length-st.n).toLocaleString()} left)`;
};
const reset=()=>{st.n=60;draw()};
const toggle=(set,v)=>{set.has(v)?set.delete(v):set.add(v);reset()};

/* ---- detail view ---- */
const SH=250,shards={};
const shard=n=>shards[n]||(shards[n]=fetch(`details/${n}.json`).then(r=>r.ok?r.json():[]).catch(()=>[]));
const srcPath=i=>i.u.replace(/^(tree|blob)\/HEAD\/?/,"");
const install=i=>{const p=srcPath(i),repo=i.r,last=(p.split("/").filter(Boolean).pop()||repo.split("/")[1]).replace(/\.agent\.md$|\.md$/,"");
 if(i.t==="Skill")return [["Claude Code (this project)",`npx degit ${repo}${p?"/"+p:""} .claude/skills/${last}`],["Claude Code (all projects)",`npx degit ${repo}${p?"/"+p:""} ~/.claude/skills/${last}`]];
 if(i.t==="Subagent")return [["Claude Code (this project)",`mkdir -p .claude/agents && curl -fsSL https://raw.githubusercontent.com/${repo}/HEAD/${p} -o .claude/agents/${last}.md`]];
 if(i.t==="Plugin")return i.m?[["In Claude Code, run",`/plugin marketplace add ${repo}\n/plugin install ${i.n}@${i.m}`]]:[["In Claude Code, run",`/plugin marketplace add ${repo}`],["Note","This repo has no marketplace file at its root; follow its README if the command above does not list the plugin."]];
 return [["Setup","See the server's README on GitHub for the install command for your client."]]};
let simVec=null;
const similar=i=>{if(SEM.V){const V=SEM.V,o=i._i*384,out=[];ITEMS.forEach((x,j)=>{if(j===i._i||x.n===i.n)return;let d=0;const p=j*384;for(let k=0;k<384;k++)d+=V[o+k]*V[p+k];out.push([d/(SEM.NR[i._i]*SEM.NR[j]),x])});
  return out.sort((p,q)=>q[0]-p[0]).slice(0,6).map(z=>z[1])}
 if(!simVec){simVec=ITEMS.map(x=>{const v=new Map();let n=0;for(const[t,c]of x._f){const df=IDX.df.get(t)||1,w=c*Math.log(IDX.N/df);v.set(t,w);n+=w*w}return{v,n:Math.sqrt(n)||1}})}
 const a=simVec[i._i],out=[];ITEMS.forEach((x,j)=>{if(j===i._i||x.n===i.n)return;const b=simVec[j];let d=0;for(const[t,w]of a.v){const u=b.v.get(t);if(u)d+=w*u}if(d>0)out.push([d/(a.n*b.n),x])});
 return out.sort((p,q)=>q[0]-p[0]).slice(0,6).map(z=>z[1])};
let lastFocus=null;
const openItem=async idx=>{const i=ITEMS[idx];if(!i)return;lastFocus=document.activeElement;const ty=TYPES.find(t=>t[0]===i.t),rp=STARS[i.r],url=`https://github.com/${i.r}${i.u?"/"+i.u:""}`;
 $("dlg").style.setProperty("--c",`var(${ty[1]})`);
 $("dBody").innerHTML=`<div class="dk">${esc(i.t)}</div><h2 id="dTitle">${esc(i.n)}</h2><p class="dd">${esc(i.d)}</p>
 <div class="tags">${i.g.map(g=>`<button class="tg" data-tag="${esc(g)}">${esc(g)}</button>`).join("")}</div>
 <dl class="facts"><div><dt>Source</dt><dd><a href="https://github.com/${esc(i.r)}">${esc(i.r)}</a></dd></div>${rp?`<div><dt>Repo stars</dt><dd>${k(rp.s)}</dd></div><div><dt>Last push</dt><dd>${esc(rp.d)}</dd></div>`:""}${i.also.length?`<div><dt>Also in</dt><dd>${i.also.map(esc).join(", ")}</dd></div>`:""}</dl>
 <a class="gh" href="${esc(url)}">Open on GitHub</a>
 <h3>Install</h3>${install(i).map(([l,c])=>l==="Note"||l==="Setup"?`<p class="note2">${esc(c)}</p>`:`<div class="cmd"><span>${esc(l)}</span><pre><code>${esc(c)}</code></pre><button class="copy" data-copy="${esc(c)}">Copy</button></div>`).join("")}
 <p class="note2">Read the files before installing: skills and plugins run with your agent's permissions.</p>
 <h3>Preview</h3><pre class="prev" id="dPrev">Loading…</pre>
 <h3>Similar items</h3><div class="sim">${similar(i).map(x=>`<button class="open simb" data-i="${x._i}"><b>${esc(x.n)}</b><span>${esc(x.t)} · ${esc(x.r)}</span></button>`).join("")||"<p>None found.</p>"}</div>`;
 $("dlg").hidden=false;$("shade").hidden=false;document.body.classList.add("lock");$("dClose").focus();
 try{history.replaceState(null,"","#item-"+idx)}catch(e){}
 const b=(await shard(Math.floor(idx/SH)))[idx%SH];if(ITEMS[idx]===i&&$("dPrev"))$("dPrev").textContent=b||"No preview available for this item. Open it on GitHub to read it."};
const closeItem=()=>{if($("dlg").hidden)return;$("dlg").hidden=true;$("shade").hidden=true;document.body.classList.remove("lock");try{history.replaceState(null,"",location.pathname+location.search)}catch(e){}lastFocus?.focus?.()};

document.addEventListener("click",e=>{
 const b=e.target.closest("button");if(!b){if(e.target.id==="shade")closeItem();return}
 if(b.dataset.copy!==undefined){navigator.clipboard?.writeText(b.dataset.copy).then(()=>{b.textContent="Copied";setTimeout(()=>b.textContent="Copy",1500)},()=>{b.textContent="Select and copy";});return}
 if(b.classList.contains("open")){openItem(+b.dataset.i);return}
 if(b.id==="dClose"){closeItem();return}
 if(b.dataset.t){toggle(st.types,b.dataset.t)}
 else if(b.dataset.tag){closeItem();toggle(st.tags,b.dataset.tag);if(b.classList.contains("tg"))$("vItems").scrollIntoView({behavior:"smooth"})}
 else if(b.dataset.rm){st.tags.delete(b.dataset.rm);reset()}
 else if(b.dataset.rmt){st.types.delete(b.dataset.rmt);reset()}
 else if(b.dataset.rmr){st.repo="";reset()}
 else if(b.id==="clr"){st.types.clear();st.tags.clear();st.repo="";st.q="";$("q").value="";reset()}
 else if(b.id==="more"){st.n+=60;draw()}
 else if(b.dataset.ex){$("q").value=b.dataset.ex;st.q=b.dataset.ex;st.sort="rel";$("sort").value="rel";show("items");reset()}
 else if(b.dataset.src){st.repo=b.dataset.src;st.tags.clear();st.types.clear();show("items");reset();window.scrollTo(0,0)}
});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeItem()});
document.addEventListener("change",e=>{if(e.target.id==="repo"){st.repo=e.target.value;reset()}if(e.target.id==="sort"){st.sort=e.target.value;reset()}});
document.addEventListener("toggle",e=>{const d=e.target;if(d.dataset&&d.dataset.g){d.open?open0.add(d.dataset.g):open0.delete(d.dataset.g);try{localStorage.setItem("cat-open",JSON.stringify([...open0]))}catch(x){}}},true);
$("q").addEventListener("focus",()=>{if(ITEMS.length)ensureSem()});
let tm;$("q").addEventListener("input",()=>{clearTimeout(tm);tm=setTimeout(()=>{st.q=$("q").value.trim();if(location.hash==="#repos")show("items");reset()},150)});

const repoView=()=>{const has=new Set(ITEMS.map(i=>i.r));$("vRepos").innerHTML=CATS.map(c=>{const g=R.filter(r=>r.c===c[0]).sort((a,b)=>b.p-a.p||b.s-a.s);return g.length?`<section class="cat"><h2>${esc(c[1])}</h2><p class="cd">${esc(c[2])}</p><div class="rgrid">${g.map(r=>`<article class="rc"><h3><a href="https://github.com/${esc(r.n)}">${esc(r.n)}</a></h3><p>${esc(r.t)}</p>${has.has(r.n)?`<button data-src="${esc(r.n)}">Browse its ${ITEMS.filter(i=>i.r===r.n).length} items</button>`:""}<div class="m"><span><b>${k(r.s)}</b> stars</span><span>last push ${esc(r.d)}</span>${r.p?"<span>top pick</span>":""}</div></article>`).join("")}</div></section>`:""}).join("")};
const show=v=>{const it=v!=="repos";$("vItems").hidden=!it;$("vRepos").hidden=it;$("types").hidden=!it;$("t-items").setAttribute("aria-selected",it);$("t-repos").setAttribute("aria-selected",!it);if(!it&&!$("vRepos").innerHTML)repoView();const h=it?"":"#repos";if(location.hash!==h&&!location.hash.startsWith("#item-"))history.replaceState(null,"",h||location.pathname+location.search)};
$("t-items").addEventListener("click",()=>show("items"));
$("t-repos").addEventListener("click",()=>show("repos"));
window.addEventListener("hashchange",()=>{if(location.hash==="#repos")show("repos");else if(!location.hash.startsWith("#item-"))show("items")});

(async()=>{
 try{
  const res=await fetch("items.json");const rd=res.body.getReader();let got=0,parts=[];
  for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;$("load").textContent=`Loading the catalog… ${Math.round(got/1024)} KB`}
  const buf=new Uint8Array(got);let o=0;for(const p of parts){buf.set(p,o);o+=p.length}
  ITEMS=JSON.parse(new TextDecoder().decode(buf));ITEMS.forEach((i,j)=>i._i=j);buildIdx();loadVecs();
  $("h1").textContent=`${ITEMS.length.toLocaleString()} skills, subagents and plugins. Describe your task to find them.`;
  draw();show(location.hash==="#repos"?"repos":"items");
  const m=location.hash.match(/^#item-(\d+)$/);if(m)openItem(+m[1]);
 }catch(e){$("res").innerHTML='<div class="empty">The catalog file could not load. Reload the page to try again.</div>';$("count").textContent=""}
})();
}
