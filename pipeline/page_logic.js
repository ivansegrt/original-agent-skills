const esc=s=>String(s??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
const k=s=>s>=1000?(s/1000).toFixed(s>=100000?0:1)+"k":String(s);
const $=id=>document.getElementById(id);
const STARS=Object.fromEntries(R.map(r=>[r.n,r]));
let ITEMS=[],st={q:"",types:new Set(),tags:new Set(),tools:new Set(),repo:"",n:60,sort:"rel"},open0=new Set(["Languages & frameworks"]);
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
 if(skip!=="tool"&&st.tools.size&&!i._w.some(t=>st.tools.has(t)))return false;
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
  if(!SEM.V)await (SEM.vp||loadVecs());if(!SEM.V)throw new Error("no vectors");
  // GitHub Pages serves the real model files from pipeline/model/; the Claude artifact host only text, so it uses sem/ (model in base64)
  const raw=await fetch("pipeline/model/config.json").then(r=>r.ok?r.json():null).then(j=>!!(j&&j.hidden_size),()=>false),dir=raw?"pipeline/model/":"sem/";
  const base=new URL(dir,location.href).href,mod=await import(base+"minilm.mjs");
  const [wasm,model,vocab]=await Promise.all([getBuf(dir+"ort-wasm-simd-threaded.wasm",raw?33:42),raw?getBuf(dir+"model_quantized.onnx",33):getBuf("sem/model.txt",42).then(b=>unb64(new TextDecoder().decode(b))),fetch(dir+"vocab.txt").then(r=>r.text())]);
  SEM.emb=await mod.loadEmbedder({model,vocab,wasmBinary:wasm.buffer,wasmPaths:base});
  semStatus("Meaning search on");if(st.q)semQuery(st.q);
 }catch(e){semStatus("Keyword search only (meaning search could not load)")}})());
const semQuery=async q=>{if(!SEM.emb||SEM.cos.has(q))return;SEM.cos.set(q,null);
 try{const[v]=await SEM.emb([q]),V=SEM.V,N=ITEMS.length,c=new Float32Array(N);
  for(let j=0;j<N;j++){let s=0;const o=j*384;for(let d=0;d<384;d++)s+=V[o+d]*v[d];c[j]=s/SEM.NR[j]}
  const srt=[...c].sort((a,b)=>b-a);SEM.cos.set(q,{c,top:srt[0],fl:Math.max(.12,srt[Math.min(199,N-1)])});if(st.q===q){const n=st.n;draw();st.n=n}}catch(e){SEM.cos.delete(q)}};
const results0=skip=>{const base=ITEMS.filter(i=>match(i,skip));if(!st.q)return base;
 const w=expand(st.q);const cs=concepts(st.q);
 const out=[];if(w.size)for(const i of base){let s=score(i,w);if(s>0){const cov=cs.filter(c=>c.some(t=>hasTok(i,t))).length/cs.length;i._s=s*(.25+1.75*cov*cov);out.push(i)}}
 const sm=SEM.cos.get(st.q);if(!sm){if(SEM.emb)semQuery(st.q);else if(st.q.length>2)ensureSem();return w.size?out:base}
 /* blend: keyword score scaled to its best hit, meaning score scaled between the 200th and the best item;
    the meaning side counts for less when even the best item is a weak match */
 const{c,top,fl}=sm,mx=Math.max(1e-9,...out.map(i=>i._s)),ws=Math.min(.5,Math.max(.2,(top-.25)/.2)),inn=new Set(out),thr=Math.max(.3,top-.12);
 for(const i of base)if(!inn.has(i)&&c[i._i]>=thr){i._s=0;out.push(i)}
 for(const i of out){const m=Math.max(0,(c[i._i]-fl)/(top-fl));i._s=(1-ws)*i._s/mx+ws*m*m}
 return out};
/* ---- which coding agents an item works in, read from its format ----
   SKILL.md is the open Agent Skills format and MCP is an open protocol, so both work in every agent below.
   Plugins (.claude-plugin) and agents/*.md subagents are Claude Code formats; *.agent.md files are GitHub Copilot custom agents. */
const TOOLS=[["claude-code","Claude Code"],["codex","Codex"],["cursor","Cursor"],["gemini-cli","Gemini CLI"],["github-copilot","GitHub Copilot"],["opencode","OpenCode"]];
const TOOLN=Object.fromEntries(TOOLS),ALLT=TOOLS.map(t=>t[0]);
const worksIn=i=>i.t==="Skill"||i.t==="MCP server"?ALLT:/\.agent\.md$/.test(i.u)?["github-copilot"]:["claude-code"];

/* ---- match my project: detect the stack from a repo or dependency files, then rank items by fit ---- */
let FIT=null; // {src, tags:[[tag,weight]], libs:[token]}
const LANG={Python:"Python",TypeScript:"TypeScript & Node",JavaScript:"TypeScript & Node",Go:"Go",Rust:"Rust",Java:"Java & Kotlin",Kotlin:"Java & Kotlin","C#":"C# & .NET","F#":"C# & .NET",PHP:"PHP & Laravel",Blade:"PHP & Laravel",Ruby:"Ruby & Rails",Swift:"Swift & iOS","Objective-C":"Swift & iOS",Dart:"Mobile & Flutter",C:"C, C++ & embedded","C++":"C, C++ & embedded",HTML:"Frontend & CSS",CSS:"Frontend & CSS",SCSS:"Frontend & CSS",Vue:"Vue, Angular, Svelte",Svelte:"Vue, Angular, Svelte",Astro:"Vue, Angular, Svelte",HCL:"Terraform & IaC",Dockerfile:"Docker & Kubernetes",Shell:"DevOps & CI/CD","Jupyter Notebook":"Data & analytics",R:"Data & analytics",Julia:"Science & research",Solidity:"Blockchain & web3",GDScript:"Game dev",ShaderLab:"Game dev",TeX:"Docs, PDF & Office",MDX:"Docs, PDF & Office"};
const DEP=[
 [/^(react|react-dom|next|gatsby|@remix-run\/.+|react-router(-dom)?|@tanstack\/react-.+)$/,"React & Next.js"],
 [/^(react-native|expo|flutter|@capacitor\/core|@ionic\/.+)$/,"Mobile & Flutter"],
 [/^(vue|nuxt|@angular\/core|svelte|@sveltejs\/kit|solid-js|astro)$/,"Vue, Angular, Svelte"],
 [/^(tailwindcss|sass|postcss|styled-components|@emotion\/react|bootstrap|@mui\/material|@chakra-ui\/react|@radix-ui\/.+|framer-motion|motion|@shadcn\/ui)$/,"Frontend & CSS"],
 [/^(storybook|@storybook\/.+|@radix-ui\/.+|@mui\/material|framer-motion|lucide-react)$/,"Design & UI/UX"],
 [/^(typescript|express|fastify|koa|@nestjs\/core|hono|vite|webpack|esbuild|bun-types|@types\/node)$/,"TypeScript & Node"],
 [/^(express|fastify|koa|@nestjs\/core|hono|graphql|@apollo\/.+|@trpc\/.+|fastapi|flask|django|djangorestframework|starlette|uvicorn|gin|echo|fiber|chi|axum|actix-web|rocket|spring-boot.*|spring-web.*|laravel\/framework|rails|sinatra|grpcio|@grpc\/.+)$/,"APIs & backend"],
 [/^(django|flask|fastapi|pydantic|numpy|pandas|poetry)$/,"Python"],
 [/^(prisma|@prisma\/client|drizzle-orm|typeorm|sequelize|mongoose|mongodb|pg|postgres|postgresql|mysql2?|mariadb|sqlite3|better-sqlite3|redis|ioredis|knex|kysely|sqlalchemy|psycopg2?(-binary)?|psycopg|asyncpg|alembic|gorm|diesel|sqlx|@supabase\/supabase-js|supabase|neo4j.*|elasticsearch|duckdb)$/,"Databases & SQL"],
 [/^(pandas|numpy|polars|matplotlib|seaborn|plotly|scipy|jupyter|jupyterlab|notebook|dask|pyspark|duckdb|d3|chart\.js|recharts|echarts|streamlit|dbt-core|apache-airflow)$/,"Data & analytics"],
 [/^(openai|anthropic|@anthropic-ai\/sdk|langchain.*|@langchain\/.+|llama-index.*|llama_index|ai|@ai-sdk\/.+|ollama|litellm|tiktoken|instructor|dspy.*|chromadb|pinecone.*|@pinecone-database\/.+|weaviate.*|qdrant.*|faiss.*|torch|tensorflow|keras|jax|scikit-learn|sklearn|xgboost|lightgbm|onnxruntime.*|google-generativeai|@google\/genai|google-genai)$/,"AI, LLM & prompts"],
 [/^(langgraph|@langchain\/langgraph|crewai|autogen.*|pyautogen|@modelcontextprotocol\/sdk|mcp|fastmcp|claude-agent-sdk|@anthropic-ai\/claude-agent-sdk|openai-agents|@openai\/agents|smolagents|pydantic-ai|@mastra\/core|mastra|google-adk|letta|mem0ai)$/,"Agent workflows & memory"],
 [/^(@modelcontextprotocol\/sdk|mcp|fastmcp)$/,"MCP"],
 [/^(transformers|datasets|huggingface[-_]hub|@huggingface\/.+|diffusers|accelerate|peft|trl|gradio|sentence-transformers|tokenizers|smolagents|evaluate|safetensors)$/,"Hugging Face"],
 [/^(jest|vitest|mocha|chai|cypress|@playwright\/test|playwright|puppeteer|@testing-library\/.+|pytest.*|hypothesis|nose2?|rspec.*|minitest|phpunit\/phpunit|pestphp\/pest|junit.*|mockito.*|testify|tox|nox|coverage|selenium|supertest|msw)$/,"Testing & QA"],
 [/^(eslint|prettier|ruff|black|flake8|pylint|mypy|pyright|rubocop|golangci-lint|@biomejs\/biome|husky|lint-staged)$/,"Code review & refactoring"],
 [/^(aws-sdk|@aws-sdk\/.+|boto3|botocore|aws-cdk-lib|aws-cdk|serverless|aws-amplify|@aws-amplify\/.+|aws-lambda.*)$/,"AWS"],
 [/^(@azure\/.+|azure-.+)$/,"Azure"],
 [/^(firebase|firebase-admin|firebase-functions|@google-cloud\/.+|google-cloud-.+|@firebase\/.+)$/,"Google Cloud & Firebase"],
 [/^(docker|dockerode|kubernetes|@kubernetes\/client-node)$/,"Docker & Kubernetes"],
 [/^(stripe|@stripe\/.+|@lemonsqueezy\/.+|posthog.*|mixpanel.*|@segment\/.+)$/,"Business & product"],
 [/^(ethers|web3|viem|wagmi|hardhat|@openzeppelin\/.+|@solana\/.+|solana)$/,"Blockchain & web3"],
 [/^(remotion|@remotion\/.+|fluent-ffmpeg|ffmpeg-python|moviepy|opencv-python|sharp|pillow)$/,"Video & media"],
 [/^(phaser|pygame|three|@react-three\/fiber|babylonjs|pixi\.js|bevy|godot.*|raylib.*)$/,"Game dev"],
 [/^(helmet|bcrypt|bcryptjs|jsonwebtoken|jose|passport|next-auth|@auth\/.+|@clerk\/.+|cryptography|pyjwt|authlib|argon2.*|django-allauth)$/,"Security"],
 [/^(@sentry\/.+|sentry-sdk|pino|winston|loguru|prom-client|prometheus-client|@opentelemetry\/.+|opentelemetry-.+|dd-trace|ddtrace|lighthouse|web-vitals)$/,"Debugging & performance"],
 [/^(next-seo|next-sitemap|react-helmet(-async)?|@next\/third-parties)$/,"SEO & marketing"],
 [/^(docx|pdfkit|pdf-lib|pdfjs-dist|reportlab|python-docx|openpyxl|xlsx|exceljs|pptxgenjs|python-pptx|pypdf.*|pdfplumber|mkdocs.*|sphinx|@docusaurus\/core|nextra|typedoc)$/,"Docs, PDF & Office"],
 [/^(biopython|rdkit|astropy|scanpy|sympy|pymc|statsmodels)$/,"Science & research"],
 [/^(laravel\/.+|symfony\/.+|livewire\/.+)$/,"PHP & Laravel"],[/^(rails|sinatra|devise|sidekiq)$/,"Ruby & Rails"],
 [/^(spring-.+|kotlin-stdlib.*|ktor-.+)$/,"Java & Kotlin"]];
const FILES=[
 [/(^|\/)(package\.json|tsconfig[\w.-]*\.json|deno\.jsonc?|bun\.lockb?)$/,"TypeScript & Node"],
 [/(^|\/)(requirements[\w.-]*\.txt|pyproject\.toml|setup\.py|Pipfile|environment\.ya?ml)$/,"Python"],
 [/(^|\/)go\.mod$/,"Go"],[/(^|\/)Cargo\.toml$/,"Rust"],[/(^|\/)(pom\.xml|build\.gradle(\.kts)?)$/,"Java & Kotlin"],
 [/\.(csproj|sln|fsproj)$/,"C# & .NET"],[/(^|\/)composer\.json$/,"PHP & Laravel"],[/(^|\/)Gemfile$/,"Ruby & Rails"],
 [/(^|\/)(Package\.swift|Podfile)$|\.xcodeproj\//,"Swift & iOS"],[/(^|\/)pubspec\.yaml$/,"Mobile & Flutter"],
 [/(^|\/)(CMakeLists\.txt|platformio\.ini)$/,"C, C++ & embedded"],
 [/(^|\/)(Dockerfile[\w.-]*|docker-compose[\w.-]*\.ya?ml|compose\.ya?ml|Chart\.yaml)$|(^|\/)(k8s|kubernetes|helm)\//,"Docker & Kubernetes"],
 [/\.tf$|(^|\/)Pulumi\.yaml$/,"Terraform & IaC"],
 [/^\.github\/workflows\/|(^|\/)(\.gitlab-ci\.yml|Jenkinsfile|azure-pipelines\.yml|vercel\.json|netlify\.toml)$|^\.circleci\//,"DevOps & CI/CD"],
 [/^\.github\//,"Git & GitHub"],
 [/(^|\/)(serverless\.ya?ml|cdk\.json|samconfig\.toml)$|^amplify\//,"AWS"],
 [/(^|\/)(firebase\.json|cloudbuild\.ya?ml)$/,"Google Cloud & Firebase"],
 [/\.(sql|prisma)$|(^|\/)(migrations|alembic)\//,"Databases & SQL"],
 [/\.ipynb$/,"Data & analytics"],
 [/(^|\/)(SKILL\.md|CLAUDE\.md|AGENTS\.md|\.mcp\.json)$|^\.(claude|cursor)\//,"Agent workflows & memory"],
 [/(^|\/)project\.godot$|^ProjectSettings\//,"Game dev"],[/\.sol$/,"Blockchain & web3"],
 [/(^|\/)(mkdocs\.yml|docusaurus\.config\.[jt]s)$/,"Docs, PDF & Office"],
 [/(^|\/)(tests?|__tests__|e2e|cypress)\/|\.(test|spec)\.[jt]sx?$|_test\.go$|(^|\/)test_[\w]+\.py$/,"Testing & QA"],
 [/(^|\/)(openapi|swagger)\.(ya?ml|json)$/,"APIs & backend"],
 [/\.(scss|css)$/,"Frontend & CSS"],[/\.[jt]sx$/,"React & Next.js"],[/\.(vue|svelte)$/,"Vue, Angular, Svelte"]];
const MANI=/^(package\.json|requirements[\w.-]*\.txt|pyproject\.toml|Pipfile|setup\.py|go\.mod|Cargo\.toml|Gemfile|composer\.json|pom\.xml|build\.gradle(\.kts)?|pubspec\.yaml|Dockerfile|docker-compose\.ya?ml|compose\.ya?ml|environment\.ya?ml)$/;
const GENERIC=new Set("client core types type dom cli sdk api js node plugin plugins config utils util tools dev server common lib react python typ admin typescript javascript hatchl setuptool wheel binary extra extras async loader runtime parser test kit ui web app http next env dotenv".split(" "));
/* dependency names from one file; name may be "" for pasted text, then the format is sniffed */
const parseDeps=(name,text)=>{const out=new Set(),add=d=>{d=String(d).trim().toLowerCase();if(d&&d.length<80)out.add(d)},t=String(text||"");
 const base=(name||"").split("/").pop();
 const json=()=>{try{const j=JSON.parse(t);for(const k of["dependencies","devDependencies","peerDependencies","optionalDependencies","require","require-dev"])Object.keys(j[k]||{}).forEach(add);return true}catch(e){return false}};
 const reqs=s=>s.split(/\r?\n/).forEach(l=>{l=l.replace(/#.*/,"").trim();if(!l||l.startsWith("-"))return;const m=l.match(/^([A-Za-z0-9][\w.\-]*)(\[[^\]]*\])?\s*([<>=~!;@ ]|$)/);if(m)add(m[1])});
 const toml=()=>{let sec="";t.split(/\r?\n/).forEach(l=>{const h=l.match(/^\s*\[+([^\]]+)\]+/);if(h){sec=h[1];return}
   if(/dependencies|dev-dependencies|build-dependencies/.test(sec)){const m=l.match(/^\s*([A-Za-z0-9][\w.\-]*)\s*=/);if(m&&m[1]!=="python")add(m[1])}});
  for(const m of t.matchAll(/(?:dependencies|requires)\s*=\s*\[([\s\S]*?)\]/g))for(const q of m[1].matchAll(/["']([A-Za-z0-9][\w.\-]*)/g))add(q[1])};
 const gomod=()=>{for(const m of t.matchAll(/^\s*(?:require\s+)?([\w.\-]+\.[a-z]{2,}\/[\w.\-\/]+)\s+v\d/gm)){const p=m[1].split("/");add(p[p.length-1].replace(/^v\d+$/,"")||p[p.length-2])}};
 const gem=()=>{for(const m of t.matchAll(/^\s*gem\s+["']([^"']+)/gm))add(m[1])};
 const pom=()=>{for(const m of t.matchAll(/<artifactId>\s*([\w.\-]+)\s*<\/artifactId>/g))add(m[1]);for(const m of t.matchAll(/["']([\w.\-]+):([\w.\-]+)(?::[\w.\-]+)?["']/g))add(m[2])};
 const pubspec=()=>{let on=false;t.split(/\r?\n/).forEach(l=>{if(/^(dependencies|dev_dependencies):/.test(l)){on=true;return}if(/^\S/.test(l))on=false;const m=l.match(/^\s{2}([a-z][\w]*):/);if(on&&m)add(m[1])})};
 const docker=()=>{for(const m of t.matchAll(/^\s*FROM\s+(?:--\S+\s+)?([\w.\-\/]+)/gim))add(m[1].split("/").pop());for(const m of t.matchAll(/^\s*image:\s*["']?([\w.\-\/]+)/gim))add(m[1].split("/").pop())};
 const setup=()=>{const m=t.match(/install_requires\s*=\s*\[([\s\S]*?)\]/);if(m)for(const q of m[1].matchAll(/["']([A-Za-z0-9][\w.\-]*)/g))add(q[1])};
 if(/\.json$/i.test(base))json();
 else if(/^requirements.*\.txt$/i.test(base))reqs(t);
 else if(/\.toml$/i.test(base)||base==="Pipfile")toml();
 else if(base==="go.mod")gomod();else if(base==="Gemfile")gem();
 else if(/^(pom\.xml|build\.gradle(\.kts)?)$/.test(base))pom();
 else if(base==="pubspec.yaml")pubspec();
 else if(/^(Dockerfile|docker-compose.*|compose\.ya?ml)/.test(base))docker();
 else if(base==="setup.py")setup();
 else if(/environment\.ya?ml$/.test(base))t.split(/\r?\n/).forEach(l=>{const m=l.match(/^\s*-\s*([A-Za-z][\w.\-]*)/);if(m)add(m[1])});
 else{ /* pasted text: sniff, and also accept a plain list of names */
  if(/^\s*\{/.test(t)&&json()){} else{
   if(/^\s*\[(project|tool\.poetry|package|dependencies|workspace)/m.test(t))toml();
   if(/^module\s+\S+/m.test(t))gomod();
   if(/^\s*gem\s+["']/m.test(t))gem();
   if(/<artifactId>|implementation\s*\(?["']/.test(t))pom();
   if(/^\s*FROM\s+\S+/im.test(t))docker();
   if(/install_requires/.test(t))setup();
   if(!out.size)reqs(t.replace(/[,;]+/g,"\n"))}}
 return [...out]};
/* turn languages (bytes per language), file paths and parsed files into a weighted tag profile and library words */
const lt=l=>tok(l)[0]||l;
const buildFit=(src,langs,paths,files)=>{const w=new Map(),bump=(t,v)=>w.set(t,Math.min(2.4,(w.get(t)||0)+v));
 const tot=Object.values(langs||{}).reduce((a,b)=>a+b,0);
 for(const[l,b]of Object.entries(langs||{})){const sh=b/tot,t=LANG[l];if(t&&sh>=.04)bump(t,.5+1.3*sh)}
 const seen=new Set();for(const p of paths||[])for(const[re,t]of FILES)if(!seen.has(t)&&re.test(p)){seen.add(t);bump(t,.6)}
 const deps=new Set();for(const[n,txt]of files||[])parseDeps(n,txt).forEach(d=>deps.add(d));
 const hits=new Map();for(const d of deps)for(const[re,t]of DEP)if(re.test(d))hits.set(t,(hits.get(t)||0)+1);
 for(const[t,n]of hits)bump(t,.7+.35*Math.min(3,n-1));
 const mx=Math.max(0,...w.values());
 const tags=[...w].filter(([,v])=>v>=mx*.25).sort((a,b)=>b[1]-a[1]).slice(0,9).map(([t,v])=>[t,Math.round(v/mx*100)/100]);
 /* library words: only names the catalog itself mentions, and not ones that are everywhere */
 const libs=[],lim=IDX.N*.06;
 /* a scoped package counts by its scope (@prisma/client -> prisma); an unscoped one only when its name is one word (zod, stripe) */
 for(const d of deps){const sc=d.match(/^@([^/]+)\//),nm=(sc?sc[1]:d).replace(/(-?ui|-?js|hq|labs|-dev|-io)$/,"").replace(/[-_.]?js$/,"");const ts=tok(nm.replace(/[-_.\/]+/g," "));
  if(ts.length!==1)continue;const x=ts[0];if(x.length<3||GENERIC.has(x)||libs.some(l=>lt(l)===x))continue;const n=IDX.df.get(x)||0;if(n>=1&&n<=lim)libs.push(nm.replace(/[^a-z0-9#+.]/g,""))}
 libs.sort((a,b)=>(IDX.df.get(lt(a))||0)-(IDX.df.get(lt(b))||0));
 return {src,tags,libs:libs.slice(0,12),deps:deps.size}};
const fitScore=i=>{let s=0,why=[];
 for(const[t,wt]of FIT.tags){const pos=i.g.indexOf(t);if(pos>=0){s+=wt/(1+.35*pos);why.push(t)}}
 s/=Math.sqrt(Math.max(1,i.g.length))*.6+.4;
 const libHit=FIT.libs.filter(l=>i._f.has(lt(l)));
 i._why=why;i._libs=libHit;return s};
const applyFit=rows=>{if(!FIT||!FIT.tags.length&&!FIT.libs.length)return rows;
 const lw=FIT.libs.length?new Map(FIT.libs.map(l=>[lt(l),1])):null,out=[];
 for(const i of rows){const t=fitScore(i),l=lw?score(i,lw):0;if(t<=0&&l<=0)continue;i._ft=t;i._fl=l;out.push(i)}
 const mt=Math.max(1e-9,...out.map(i=>i._ft)),ml=Math.max(1e-9,...out.map(i=>i._fl)),mq=st.q?Math.max(1e-9,...out.map(i=>i._s||0)):1;
 for(const i of out){const star=Math.log10((STARS[i.r]?.s||1000))/60;let f=(lw?.62:1)*i._ft/mt+(lw?.38*i._fl/ml:0)+star;i._s=st.q?.5*(i._s||0)/mq+.5*f:f}
 /* spread the top of the list across the detected technologies instead of 60 items of the strongest one */
 out.sort((a,b)=>b._s-a._s);const used=new Map();
 for(const i of out.slice(0,400)){const k=i._why[0]||i._libs[0]||"";const n=used.get(k)||0;i._s/=1+.08*n;used.set(k,n+1)}
 return out};
const PEX=`{
  "name": "shop-demo",
  "dependencies": {
    "next": "15.1.0", "react": "19.0.0", "@prisma/client": "6.2.0",
    "stripe": "17.5.0", "tailwindcss": "4.0.0", "next-auth": "5.0.0"
  },
  "devDependencies": { "typescript": "5.7.0", "@playwright/test": "1.49.0", "eslint": "9.17.0" }
}`;
const pMsg=(t,err)=>{const e=$("pMsg");e.textContent=t;e.classList.toggle("err",!!err)};
const startFit=f=>{if(!f.tags.length&&!f.libs.length){pMsg("No known technologies found in that. Try package.json, requirements.txt or another file from the list.",true);return}
 FIT=f;st.sort="rel";$("sort").value="rel";show("items");pMsg(`Found ${f.tags.length} technologies${f.libs.length?" and "+f.libs.length+" libraries":""}.`);reset();$("vItems").scrollIntoView({behavior:"smooth"})};
const gh=async p=>{const r=await fetch("https://api.github.com/"+p,{headers:{Accept:"application/vnd.github+json"}});
 if(r.status===403||r.status===429)throw new Error("limit");if(r.status===404)throw new Error("missing");if(!r.ok)throw new Error("http "+r.status);return r.json()};
const readRepo=async url=>{const m=url.trim().match(/github\.com[/:]([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[/?#]|$)/i)||url.trim().match(/^([\w.-]+)\/([\w.-]+)$/);
 if(!m){pMsg("That doesn't look like a GitHub repo link. Use https://github.com/owner/repo.",true);return}
 const [o,r]=[m[1],m[2]];pMsg(`Reading ${o}/${r} on GitHub…`);
 try{const meta=await gh(`repos/${o}/${r}`),br=meta.default_branch,enc=s=>s.split("/").map(encodeURIComponent).join("/");
  const [langs,tree]=await Promise.all([gh(`repos/${o}/${r}/languages`),gh(`repos/${o}/${r}/git/trees/${encodeURIComponent(br)}?recursive=1`)]);
  const paths=(tree.tree||[]).filter(x=>x.type==="blob").map(x=>x.path);
  const want=paths.filter(p=>MANI.test(p.split("/").pop())&&p.split("/").length<=3&&!/(^|\/)(node_modules|vendor|examples?|fixtures|tests?|docs)\//.test(p)).sort((a,b)=>a.split("/").length-b.split("/").length).slice(0,10);
  pMsg(`Reading ${want.length} dependency file${want.length===1?"":"s"} from ${o}/${r}…`);
  const txt=await Promise.all(want.map(p=>fetch(`https://raw.githubusercontent.com/${o}/${r}/${enc(br)}/${enc(p)}`).then(x=>x.ok?x.text():"",()=>"")));
  startFit(buildFit(`${meta.full_name||o+"/"+r}`,langs,paths,want.map((p,j)=>[p,txt[j]])));
 }catch(e){pMsg(e.message==="limit"?"GitHub's limit for anonymous lookups (60 an hour) is used up. Paste or drop the files instead.":e.message==="missing"?"That repo was not found or is private. For a private repo, paste or drop its files instead.":"Couldn't reach GitHub from this page. Paste or drop your files instead (in the Claude preview, outside connections are blocked; the public site can read repo links).",true)}};
const readFiles=async list=>{const fs=[...list].slice(0,20);if(!fs.length)return;const files=await Promise.all(fs.map(async f=>[f.name,f.size<2e6?await f.text():""]));
 startFit(buildFit(fs.length===1?fs[0].name:`${fs.length} files`,null,fs.map(f=>f.name),files))};

/* ---- shareable links: query, filters and project match live in the URL's query string ---- */
const SITE="https://ivansegrt.github.io/original-agent-skills/";
const toParams=()=>{const p=new URLSearchParams();if(st.q)p.set("q",st.q);st.types.forEach(t=>p.append("type",t));st.tags.forEach(t=>p.append("tag",t));
 if(st.tools.size)p.set("tool",[...st.tools].join(","));if(st.repo)p.set("repo",st.repo);if(st.sort!=="rel")p.set("sort",st.sort);
 if(FIT){FIT.tags.forEach(([t,w])=>p.append("fit",w===1?t:t+"*"+w));if(FIT.libs.length)p.set("lib",FIT.libs.join(","));if(FIT.src)p.set("from",FIT.src)}
 return p.toString().replace(/%2C/gi,",").replace(/%2F/gi,"/")};
const fromParams=s=>{const p=new URLSearchParams(s),tags=new Set(GROUPS.flatMap(g=>g[1]));
 st.q=(p.get("q")||"").slice(0,200);$("q").value=st.q;
 p.getAll("type").forEach(t=>{if(TYPES.some(x=>x[0]===t))st.types.add(t)});
 p.getAll("tag").forEach(t=>{if(tags.has(t))st.tags.add(t)});
 (p.get("tool")||"").split(",").forEach(t=>{if(TOOLN[t])st.tools.add(t)});
 const rp=p.get("repo");if(rp&&ITEMS.some(i=>i.r===rp))st.repo=rp;
 const so=p.get("sort");if(so==="stars"||so==="az"){st.sort=so;$("sort").value=so}
 const ft=p.getAll("fit").map(x=>{const[t,w]=x.split("*");return[t,Math.min(1,Math.max(.05,+w||1))]}).filter(([t])=>tags.has(t)).slice(0,12);
 const lb=(p.get("lib")||"").split(",").map(x=>x.trim().toLowerCase()).filter(x=>/^[a-z0-9#+.]{2,40}$/.test(x)).slice(0,12);
 if(ft.length||lb.length)FIT={src:(p.get("from")||"").slice(0,100),tags:ft,libs:lb}};
let urlT;const syncUrl=()=>{clearTimeout(urlT);urlT=setTimeout(()=>{const qs=toParams();try{history.replaceState(null,"",location.pathname+(qs?"?"+qs:"")+location.hash)}catch(e){}},250)};
const shareUrl=()=>{const qs=toParams(),here=/^https?:$/.test(location.protocol)&&!/claude|anthropic|usercontent/i.test(location.hostname);return (here?location.origin+location.pathname:SITE)+(qs?"?"+qs:"")};
const drawFit=()=>{const e=$("fit");if(!FIT){e.hidden=true;e.innerHTML="";return}e.hidden=false;
 e.innerHTML=`<h2>Ranked for ${esc(FIT.src||"your project")}</h2>
 <div class="row"><span>Detected</span>${FIT.tags.map(([t,w])=>`<button class="chip" data-unfit="${esc(t)}" title="Remove from the match">${esc(t)} <i>${Math.round(w*100)}% ✕</i></button>`).join("")||"<span>no technologies</span>"}</div>
 ${FIT.libs.length?`<div class="row"><span>Libraries</span>${FIT.libs.map(l=>`<button class="chip" data-unlib="${esc(l)}" title="Remove from the match">${esc(l)} <i>✕</i></button>`).join("")}</div>`:""}
 <div class="row"><button class="clear" id="fitEdit">Match another project</button><button class="clear" id="fitX">Stop matching</button></div>`};

const results=skip=>applyFit(results0(skip));
const drawTypes=()=>{const base=results("type");$("types").innerHTML=TYPES.map(([t,c,l])=>`<button class="ty" data-t="${t}" aria-pressed="${st.types.has(t)}"><i style="background:var(${c})"></i>${l} <b>${base.filter(i=>i.t===t).length}</b></button>`).join("")};
const drawSide=rows=>{
 const tr=st.tools.size?results("tool"):rows,tc={};for(const i of tr)for(const t of i._w)tc[t]=(tc[t]||0)+1;const tm=Math.max(1,...Object.values(tc));
 const cnt={};for(const i of rows)for(const g of i.g)cnt[g]=(cnt[g]||0)+1;
 const mx=Math.max(1,...Object.values(cnt));
 const repos=[...new Set(ITEMS.map(i=>i.r))].sort((a,b)=>a.localeCompare(b));
 $("side").innerHTML=`<details open><summary>Works in</summary><p class="tnote">Skills and MCP servers work in all of these. Plugins and most subagents are Claude Code formats; .agent.md agents are for GitHub Copilot.</p>${TOOLS.map(([id,l])=>{const c=tc[id]||0,on=st.tools.has(id);return `<button class="f" data-tool="${id}" aria-pressed="${on}"${!c&&!on?" disabled":""}><em style="width:${(c/tm*100).toFixed(1)}%"></em><span>${esc(l)}</span><b>${c}</b></button>`}).join("")}</details>`+GROUPS.map(([g,ts])=>`<details data-g="${esc(g)}"${open0.has(g)?" open":""}><summary>${esc(g)}</summary>${ts.map(t=>{const c=cnt[t]||0,on=st.tags.has(t);return `<button class="f" data-tag="${esc(t)}" aria-pressed="${on}"${!c&&!on?" disabled":""}><em style="width:${(c/mx*100).toFixed(1)}%"></em><span>${esc(t)}</span><b>${c}</b></button>`}).join("")}</details>`).join("")+
 `<details open><summary>Source repo</summary><select id="repo" aria-label="Source repo"><option value="">All ${repos.length} repos</option>${repos.map(r=>`<option${r===st.repo?" selected":""}>${esc(r)}</option>`).join("")}</select></details>`;
};
const item=i=>{const ty=TYPES.find(t=>t[0]===i.t);return `<article class="it" style="--c:var(${ty[1]})"><h3><button class="open" data-i="${i._i}">${esc(i.n)}</button><span class="kind">${esc(i.t)}</span></h3><div class="src">${esc(i.r)}${STARS[i.r]?" · "+k(STARS[i.r].s)+" stars":""}${i.also.length?" · also in "+i.also.map(esc).join(", "):""}</div><p>${esc(i.d)}</p>${FIT&&(i._why?.length||i._libs?.length)?`<div class="why">Fits your ${[i._why.length?i._why.slice(0,3).join(", "):"",i._libs.length?"uses "+i._libs.slice(0,3).join(", "):""].filter(Boolean).join(" · ")}</div>`:""}<div class="tags">${i.g.map(g=>`<button class="tg" data-tag="${esc(g)}">${esc(g)}</button>`).join("")}</div></article>`};
const draw=()=>{
 let rows=results();
 const ranked=(st.q||FIT)&&st.sort==="rel";
 if(ranked)rows.sort((a,b)=>b._s-a._s);
 else if(st.sort==="stars"||st.sort==="rel")rows.sort((a,b)=>((STARS[b.r]?.s||0)-(STARS[a.r]?.s||0))||a._i-b._i);
 else rows.sort((a,b)=>a._i-b._i);
 drawTypes();drawSide(rows);
 $("count").textContent=rows.length.toLocaleString()+(rows.length===1?" result":" results")+(ranked?(FIT?", best fit for your project first":", best matches first"):"");$("semst").textContent=SEM.state;
 $("active").innerHTML=[...st.types].map(t=>`<button class="pill" data-rmt="${esc(t)}">${esc(t)} ✕</button>`).join("")+[...st.tags].map(t=>`<button class="pill" data-rm="${esc(t)}">${esc(t)} ✕</button>`).join("")+[...st.tools].map(t=>`<button class="pill" data-rmtool="${t}">Works in ${esc(TOOLN[t])} ✕</button>`).join("")+(st.repo?`<button class="pill" data-rmr="1">${esc(st.repo)} ✕</button>`:"")+((st.types.size||st.tags.size||st.tools.size||st.repo||st.q||FIT)?'<button class="clear" id="clr">Clear all</button>':"");
 $("res").innerHTML=rows.length?rows.slice(0,st.n).map(item).join(""):'<div class="empty">Nothing matches. Try other words, or remove a filter.</div>';
 $("more").hidden=rows.length<=st.n;$("more").textContent=`Show more (${(rows.length-st.n).toLocaleString()} left)`;
 drawFit();syncUrl();
};
const reset=()=>{st.n=60;draw()};
const toggle=(set,v)=>{set.has(v)?set.delete(v):set.add(v);reset()};

/* ---- detail view ---- */
const SH=250,shards={};
const shard=n=>shards[n]||(shards[n]=fetch(`details/${n}.json`).then(r=>r.ok?r.json():[]).catch(()=>[]));
const srcPath=i=>i.u.replace(/^(tree|blob)\/HEAD\/?/,"");
const install=i=>{const p=srcPath(i),repo=i.r,last=(p.split("/").filter(Boolean).pop()||repo.split("/")[1]).replace(/\.agent\.md$|\.md$/,"");
 if(i.t==="Skill"){const ag=(st.tools.size?[...st.tools]:ALLT).filter(t=>t!=="claude-code"),nm=/^[\w.-]+$/.test(i.n)?i.n:`"${i.n.replace(/"/g,"")}"`;
  return [["Claude Code (this project)",`npx degit ${repo}${p?"/"+p:""} .claude/skills/${last}`],["Claude Code (all projects)",`npx degit ${repo}${p?"/"+p:""} ~/.claude/skills/${last}`]].filter(()=>!st.tools.size||st.tools.has("claude-code"))
   .concat(ag.length?[[`${ag.map(t=>TOOLN[t]).join(", ")} (uses the open skills CLI)`,`npx skills add ${repo} --skill ${nm} ${ag.map(t=>"-a "+t).join(" ")}`]]:[])}
 if(i.t==="Subagent"&&/\.agent\.md$/.test(p))return [["GitHub Copilot (this repo)",`mkdir -p .github/agents && curl -fsSL https://raw.githubusercontent.com/${repo}/HEAD/${p} -o .github/agents/${last}.agent.md`]];
 if(i.t==="Subagent")return [["Claude Code (this project)",`mkdir -p .claude/agents && curl -fsSL https://raw.githubusercontent.com/${repo}/HEAD/${p} -o .claude/agents/${last}.md`]];
 if(i.t==="Plugin")return i.m?[["In Claude Code, run",`/plugin marketplace add ${repo}\n/plugin install ${i.n}@${i.m}`]]:[["In Claude Code, run",`/plugin marketplace add ${repo}`],["Note","This repo has no marketplace file at its root; follow its README if the command above does not list the plugin."]];
 return [["Setup","See the server's README on GitHub for the install command for your client."]]};
/* similar items: MiniLM cosine on name+description, re-ranked so a shared name word alone (e.g. "router") is not enough:
   + rare shared tags (tags weighted by rarity), + same type, + description-only TF-IDF overlap,
   - no shared tag, - shared name word with little description overlap, - very short descriptions (the name dominates their vector).
   Weak matches are dropped (fewer than 6 is fine); same-name copies (skill + plugin) show once. */
let simVec=null,simAux=null;
const simPrep=()=>{if(simAux)return simAux;const N=ITEMS.length,df=new Map(),tc=new Map();
 const F=ITEMS.map(x=>{const m=new Map();for(const t of tok(x.d||""))m.set(t,(m.get(t)||0)+1);for(const t of m.keys())df.set(t,(df.get(t)||0)+1);x.g.forEach(g=>tc.set(g,(tc.get(g)||0)+1));return m});
 const D=F.map(m=>{const v=new Map();let n=0;for(const[t,c]of m){const w=(1+Math.log(c))*Math.log(N/(df.get(t)||1));v.set(t,w);n+=w*w}return{v,n:Math.sqrt(n)||1}});
 return simAux={D,NT:ITEMS.map(x=>new Set(tok(x.n.replace(/[-_]+/g," ")))),W:ITEMS.map(x=>(x.d||"").split(/\s+/).filter(Boolean).length),TW:g=>Math.log(N/(tc.get(g)||1))}};
const similar=i=>{if(SEM.V){const V=SEM.V,o=i._i*384,{D,NT,W,TW}=simPrep(),A=new Set(i.g),Da=D[i._i],out=[];
  ITEMS.forEach((x,j)=>{if(j===i._i||x.n===i.n)return;let d=0;const p=j*384;for(let k=0;k<384;k++)d+=V[o+k]*V[p+k];const c=d/(SEM.NR[i._i]*SEM.NR[j]);if(c<.42)return;
   let dc=0;for(const[t,w]of Da.v){const u=D[j].v.get(t);if(u)dc+=w*u}dc/=Da.n*D[j].n;
   let sh=0,ws=0,wu=0;for(const g of x.g){wu+=TW(g);if(A.has(g)){sh++;ws+=TW(g)}}for(const g of A)if(!x.g.includes(g))wu+=TW(g);
   let nm=0;for(const t of NT[j])if(NT[i._i].has(t))nm++;
   out.push([c+.15*(wu?ws/wu:0)+.15*dc+(x.t===i.t?.03:0)-(sh?0:.08)-(nm&&dc<.12?.08:0)-(Math.min(W[j],W[i._i])<8?.1:0),x])});
  out.sort((p,q)=>q[0]-p[0]);const seen=new Set(),r=[];
  for(const[s,x]of out){if(r.length>=6)break;if(seen.has(x.n))continue;if(s>=.55||(r.length<3&&s>=.5)){seen.add(x.n);r.push(x)}}return r}
 if(!simVec){simVec=ITEMS.map(x=>{const v=new Map();let n=0;for(const[t,c]of x._f){const df=IDX.df.get(t)||1,w=c*Math.log(IDX.N/df);v.set(t,w);n+=w*w}return{v,n:Math.sqrt(n)||1}})}
 const a=simVec[i._i],out=[];ITEMS.forEach((x,j)=>{if(j===i._i||x.n===i.n)return;const b=simVec[j];let d=0;for(const[t,w]of a.v){const u=b.v.get(t);if(u)d+=w*u}if(d>0)out.push([d/(a.n*b.n),x])});
 return out.sort((p,q)=>q[0]-p[0]).slice(0,6).map(z=>z[1])};
const simHtml=i=>similar(i).map(x=>`<div class="simw"><button class="open simb" data-i="${x._i}"><b>${esc(x.n)}</b><span>${esc(x.t)} · ${esc(x.r)}</span></button><button class="cmpb" data-c="${x._i}" aria-expanded="false">Compare</button><div class="cmpp tipc" hidden></div></div>`).join("")||"<p class=\"note2\">No close matches.</p>";
/* hover (or keyboard focus) on a similar item for half a second: a small card comparing it with the open item */
const simTip=document.createElement("div");simTip.id="simTip";simTip.className="tipc";simTip.setAttribute("role","tooltip");simTip.hidden=true;document.body.appendChild(simTip);
let tipT=0,tipFor=null;
const tipHide=()=>{clearTimeout(tipT);tipT=0;tipFor=null;simTip.hidden=true};
const tipHtml=(x,i)=>{const A=new Set(i.g),B=new Set(x.g),both=x.g.filter(g=>A.has(g)),onlyX=x.g.filter(g=>!A.has(g)),onlyI=i.g.filter(g=>!B.has(g));
 const cut=s=>{s=String(s||"");return s.length>200?s.slice(0,197).replace(/\s+\S*$/,"")+"…":s};
 const ty=TYPES.find(t=>t[0]===x.t)||TYPES[0],rp=STARS[x.r];let pct=0;
 if(SEM.V){const V=SEM.V,o=i._i*384,p=x._i*384;let d=0;for(let q=0;q<384;q++)d+=V[o+q]*V[p+q];pct=Math.max(0,Math.min(100,Math.round(d/(SEM.NR[i._i]*SEM.NR[x._i])*100)))}
 const lab=pct>=70?"Very close":pct>=55?"Close":"Related";
 const chips=(a,c)=>a.map(g=>`<span class="tc ${c}">${esc(g)}</span>`).join("");
 const sec=(l,a,c)=>a.length?`<div class="ts"><div class="tl">${esc(l)}</div><div class="tcs">${chips(a,c)}</div></div>`:"";
 return `<div class="th" style="--c:var(${ty[1]})"><span class="tb">${esc(x.t)}</span>${pct?`<span class="tm"><i style="width:${pct}%"></i></span><span class="tp">${lab} · ${pct}%</span>`:""}</div>
 <div class="tbody"><b class="tn">${esc(x.n)}</b><div class="tr">${esc(x.r)}${rp?` · ★ ${k(rp.s)}`:""}</div>
 <p class="td">${esc(cut(x.d))}</p>
 <div class="tf"><span class="tk ${x.t===i.t?"ok":"df"}">${x.t===i.t?"✓ Same type":`${esc(x.t)} vs ${esc(i.t.toLowerCase())}`}</span>${x.r===i.r?`<span class="tk ok">✓ Same repo</span>`:`<span class="tk df">Different repo</span>`}</div>
 ${sec("Both cover",both,"sh")}${sec("Only this one",onlyX,"ox")}${sec("Only "+i.n,onlyI,"oi")}</div>`};
const tipShow=b=>{const x=ITEMS[+b.dataset.i],i=ITEMS[+$("dBody").dataset.cur];if(!x||!i)return;simTip.innerHTML=tipHtml(x,i);simTip.hidden=false;
 const r=b.getBoundingClientRect(),w=simTip.offsetWidth,h=simTip.offsetHeight,vw=innerWidth,vh=innerHeight;
 let left=Math.min(Math.max(8,r.left+r.width/2-w/2),vw-w-8),top=r.top-h-8;if(top<8)top=Math.min(r.bottom+8,vh-h-8);
 simTip.style.left=left+"px";simTip.style.top=top+"px"};
const tipArm=b=>{if(tipFor===b)return;tipHide();tipFor=b;tipT=setTimeout(()=>{if(tipFor===b&&b.isConnected)tipShow(b)},500)};
$("dBody").addEventListener("mouseover",e=>{const b=e.target.closest(".simb");if(b)tipArm(b)});
$("dBody").addEventListener("mouseout",e=>{const b=e.target.closest(".simb");if(b&&!b.contains(e.relatedTarget))tipHide()});
$("dBody").addEventListener("focusin",e=>{const b=e.target.closest(".simb");if(b)tipArm(b);else tipHide()});
$("dBody").addEventListener("focusout",e=>{if(e.target.closest(".simb"))tipHide()});
["scroll","click"].forEach(t=>$("dBody").addEventListener(t,tipHide,true));document.addEventListener("keydown",e=>{if(e.key==="Escape")tipHide()});
/* markdown preview: escape first, then add a small safe set of tags (headings, lists, code, tables, quotes, links). Raw HTML stays visible as text. */
const mdIn=s=>{const cs=[];s=String(s).replace(/`([^`\n]+)`/g,(m,c)=>{cs.push(c);return"\u0000"+(cs.length-1)+"\u0000"});s=esc(s)
 .replace(/!\[([^\]]*)\]\(([^)\s]+)[^)]*\)/g,(m,a)=>a?`<span class="mimg">image: ${a}</span>`:"")
 .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,(m,t,u)=>`<a href="${u}" target="_blank" rel="noopener">${t}</a>`)
 .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,"$1")
 .replace(/\*\*([^*\n]+?)\*\*|__([^_\n]+?)__/g,(m,a,b)=>`<strong>${a||b}</strong>`)
 .replace(/(^|[^\w*])\*([^*\s][^*\n]*?)\*(?!\w)/g,"$1<em>$2</em>")
 .replace(/~~([^~\n]+)~~/g,"<del>$1</del>");
 return s.replace(/\u0000(\d+)\u0000/g,(m,n)=>`<code>${esc(cs[+n])}</code>`)};
const mdCells=l=>l.trim().replace(/^\||\|$/g,"").split(/(?<!\\)\|/).map(c=>c.trim());
const md=src=>{const L=String(src).replace(/\r/g,"").split("\n"),out=[];let i=0,para=[];
 const flush=()=>{if(para.length)out.push(`<p>${mdIn(para.join(" "))}</p>`);para=[]};
 if(L[0]==="---"){const e=L.indexOf("---",1);if(e>0){out.push(`<pre class="mfm"><code>${esc(L.slice(1,e).join("\n"))}</code></pre>`);i=e+1}}
 while(i<L.length){const l=L[i];let m;
  if(m=l.match(/^\s*(```|~~~)\s*([\w+#.-]*)/)){flush();const f=m[1],b=[];i++;while(i<L.length&&!L[i].trim().startsWith(f))b.push(L[i++]);i++;out.push(`<pre><code>${esc(b.join("\n"))}</code></pre>`);continue}
  if(!l.trim()){flush();i++;continue}
  if(m=l.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/)){flush();const n=m[1].length;out.push(`<div class="mh mh${n}" role="heading" aria-level="${Math.min(6,n+2)}">${mdIn(m[2])}</div>`);i++;continue}
  if(/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)){flush();out.push("<hr>");i++;continue}
  if(l.trim().startsWith("|")&&i+1<L.length&&/^\s*\|?\s*:?-{2,}/.test(L[i+1])){flush();const h=mdCells(l);i+=2;const rows=[];while(i<L.length&&L[i].trim().startsWith("|"))rows.push(mdCells(L[i++]));
   out.push(`<div class="mt"><table><thead><tr>${h.map(c=>`<th>${mdIn(c)}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${mdIn(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);continue}
  if(/^\s*>/.test(l)){flush();const b=[];while(i<L.length&&/^\s*>/.test(L[i]))b.push(L[i++].replace(/^\s*>\s?/,""));out.push(`<blockquote>${md(b.join("\n"))}</blockquote>`);continue}
  if(/^\s*([-*+]|\d+[.)])\s+/.test(l)){flush();const items=[];
   while(i<L.length){const x=L[i],mm=x.match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/);
    if(mm){items.push({d:mm[1].replace(/\t/g,"  ").length,o:/\d/.test(mm[2]),t:mm[3].replace(/^\[([ xX])\]\s+/,(q,c)=>c===" "?"☐ ":"☑ ")});i++}
    else if(x.trim()&&/^\s{2,}/.test(x)&&items.length){items[items.length-1].t+=" "+x.trim();i++}else break}
   let h="";const st=[];for(const it of items){while(st.length&&it.d<st[st.length-1].d){h+=`</li></${st.pop().o?"ol":"ul"}>`}
    if(!st.length||it.d>st[st.length-1].d){st.push(it);h+=`<${it.o?"ol":"ul"}><li>${mdIn(it.t)}`}else h+=`</li><li>${mdIn(it.t)}`}
   while(st.length)h+=`</li></${st.pop().o?"ol":"ul"}>`;out.push(h);continue}
  para.push(l.trim());i++}
 flush();return out.join("")};
let lastFocus=null;
const openItem=async idx=>{const i=ITEMS[idx];if(!i)return;lastFocus=document.activeElement;tipHide();$("dBody").dataset.cur=idx;const ty=TYPES.find(t=>t[0]===i.t),rp=STARS[i.r],url=`https://github.com/${i.r}${i.u?"/"+i.u:""}`;
 $("dlg").style.setProperty("--c",`var(${ty[1]})`);
 $("dBody").innerHTML=`<div class="dk">${esc(i.t)}</div><h2 id="dTitle">${esc(i.n)}</h2><p class="dd">${esc(i.d)}</p>
 <div class="tags">${i.g.map(g=>`<button class="tg" data-tag="${esc(g)}">${esc(g)}</button>`).join("")}</div>
 <dl class="facts"><div><dt>Source</dt><dd><a href="https://github.com/${esc(i.r)}">${esc(i.r)}</a></dd></div>${rp?`<div><dt>Repo stars</dt><dd>${k(rp.s)}</dd></div><div><dt>Last push</dt><dd>${esc(rp.d)}</dd></div>`:""}<div><dt>Works in</dt><dd>${i._w.map(t=>esc(TOOLN[t])).join(", ")}</dd></div>${i.also.length?`<div><dt>Also in</dt><dd>${i.also.map(esc).join(", ")}</dd></div>`:""}</dl>
 <a class="gh" href="${esc(url)}">Open on GitHub</a>
 <h3>Install</h3>${install(i).map(([l,c])=>l==="Note"||l==="Setup"?`<p class="note2">${esc(c)}</p>`:`<div class="cmd"><span>${esc(l)}</span><pre><code>${esc(c)}</code></pre><button class="copy" data-copy="${esc(c)}">Copy</button></div>`).join("")}
 <p class="note2">Read the files before installing: skills and plugins run with your agent's permissions.</p>
 <h3>Preview</h3><div class="prev md" id="dPrev">Loading…</div>
 <h3>Similar items</h3><div class="sim">${simHtml(i)}</div>`;
 if(!SEM.V&&SEM.vp)SEM.vp.then(()=>{const e=$("dBody").querySelector(".sim");if(SEM.V&&e&&$("dTitle").textContent===i.n)e.innerHTML=simHtml(i)});
 $("dlg").hidden=false;$("shade").hidden=false;document.body.classList.add("lock");$("dClose").focus();
 try{history.replaceState(null,"","#item-"+idx)}catch(e){}
 const b=(await shard(Math.floor(idx/SH)))[idx%SH];if(ITEMS[idx]===i&&$("dPrev")){if(b)$("dPrev").innerHTML=md(b);else $("dPrev").textContent="No preview available for this item. Open it on GitHub to read it."}};
const closeItem=()=>{if($("dlg").hidden)return;$("dlg").hidden=true;$("shade").hidden=true;document.body.classList.remove("lock");try{history.replaceState(null,"",location.pathname+location.search)}catch(e){}lastFocus?.focus?.()};

document.addEventListener("click",e=>{
 const b=e.target.closest("button");if(!b){if(e.target.id==="shade")closeItem();return}
 if(b.dataset.copy!==undefined){navigator.clipboard?.writeText(b.dataset.copy).then(()=>{b.textContent="Copied";setTimeout(()=>b.textContent="Copy",1500)},()=>{b.textContent="Select and copy";});return}
 if(b.classList.contains("cmpb")){const p=b.nextElementSibling,x=ITEMS[+b.dataset.c],i=ITEMS[+$("dBody").dataset.cur],on=p.hidden;if(on&&x&&i)p.innerHTML=tipHtml(x,i);p.hidden=!on;b.setAttribute("aria-expanded",on);b.textContent=on?"Hide":"Compare";return}
 if(b.classList.contains("open")){openItem(+b.dataset.i);return}
 if(b.id==="dClose"){closeItem();return}
 if(b.id==="share"){const u=shareUrl(),done=()=>{b.textContent="Link copied";setTimeout(()=>b.textContent="Copy link to these results",1800)};
  navigator.clipboard?.writeText(u).then(done,()=>{let o=$("shareOut");if(!o){o=document.createElement("input");o.id="shareOut";o.readOnly=true;o.setAttribute("aria-label","Link to these results");b.parentNode.appendChild(o)}o.value=u;o.select()});return}
 if(b.id==="pOpen"){const open=$("proj").hidden;$("proj").hidden=!open;b.setAttribute("aria-expanded",open);if(open)$("pUrl").focus();return}
 if(b.id==="pGo"){const t=$("pTxt").value;if(!t.trim()){pMsg("Paste a file first, or use Try an example.",true);return}startFit(buildFit("your pasted files",null,[],[["",t]]));return}
 if(b.id==="pEx"){$("pTxt").value=PEX;startFit(buildFit("example: Next.js shop",null,["package.json","tsconfig.json","prisma/schema.prisma","Dockerfile",".github/workflows/ci.yml"],[["package.json",PEX]]));return}
 if(b.id==="fitX"){FIT=null;reset();return}
 if(b.id==="fitEdit"){$("proj").hidden=false;$("pOpen").setAttribute("aria-expanded",true);window.scrollTo({top:0,behavior:"smooth"});$("pUrl").focus();return}
 if(b.dataset.unfit){FIT.tags=FIT.tags.filter(x=>x[0]!==b.dataset.unfit);if(!FIT.tags.length&&!FIT.libs.length)FIT=null;reset();return}
 if(b.dataset.unlib){FIT.libs=FIT.libs.filter(x=>x!==b.dataset.unlib);if(!FIT.tags.length&&!FIT.libs.length)FIT=null;reset();return}
 if(b.dataset.tool){toggle(st.tools,b.dataset.tool)}
 else if(b.dataset.rmtool){st.tools.delete(b.dataset.rmtool);reset()}
 else if(b.dataset.t){toggle(st.types,b.dataset.t)}
 else if(b.dataset.tag){closeItem();toggle(st.tags,b.dataset.tag);if(b.classList.contains("tg"))$("vItems").scrollIntoView({behavior:"smooth"})}
 else if(b.dataset.rm){st.tags.delete(b.dataset.rm);reset()}
 else if(b.dataset.rmt){st.types.delete(b.dataset.rmt);reset()}
 else if(b.dataset.rmr){st.repo="";reset()}
 else if(b.id==="clr"){st.types.clear();st.tags.clear();st.tools.clear();FIT=null;st.repo="";st.q="";$("q").value="";reset()}
 else if(b.id==="more"){st.n+=60;draw()}
 else if(b.dataset.ex){$("q").value=b.dataset.ex;st.q=b.dataset.ex;st.sort="rel";$("sort").value="rel";show("items");reset()}
 else if(b.dataset.src){st.repo=b.dataset.src;st.tags.clear();st.types.clear();show("items");reset();window.scrollTo(0,0)}
});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeItem()});
document.addEventListener("change",e=>{if(e.target.id==="repo"){st.repo=e.target.value;reset()}if(e.target.id==="sort"){st.sort=e.target.value;reset()}});
document.addEventListener("toggle",e=>{const d=e.target;if(d.dataset&&d.dataset.g){d.open?open0.add(d.dataset.g):open0.delete(d.dataset.g);try{localStorage.setItem("cat-open",JSON.stringify([...open0]))}catch(x){}}},true);
$("pForm").addEventListener("submit",e=>{e.preventDefault();if(ITEMS.length)readRepo($("pUrl").value)});
$("pFile").addEventListener("change",e=>{if(ITEMS.length)readFiles(e.target.files);e.target.value=""});
{const pz=$("proj");["dragenter","dragover"].forEach(n=>pz.addEventListener(n,e=>{e.preventDefault();pz.classList.add("drag")}));
 ["dragleave","drop"].forEach(n=>pz.addEventListener(n,e=>{e.preventDefault();pz.classList.remove("drag")}));
 pz.addEventListener("drop",e=>{if(ITEMS.length&&e.dataTransfer?.files?.length)readFiles(e.dataTransfer.files)})}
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
  ITEMS=JSON.parse(new TextDecoder().decode(buf));ITEMS.forEach((i,j)=>{i._i=j;i._w=worksIn(i)});buildIdx();SEM.vp=loadVecs();
  fromParams(location.search);if(FIT){$("proj").hidden=true}
  $("h1").textContent=`${ITEMS.length.toLocaleString()} skills, subagents and plugins. Describe your task to find them.`;
  draw();show(location.hash==="#repos"?"repos":"items");
  const m=location.hash.match(/^#item-(\d+)$/);if(m)openItem(+m[1]);
 }catch(e){$("res").innerHTML='<div class="empty">The catalog file could not load. Reload the page to try again.</div>';$("count").textContent=""}
})();
