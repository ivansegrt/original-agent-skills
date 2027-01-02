import json,re,sys,collections
it=json.load(open(sys.argv[1]))
UP={'gsap','hyperframes','hyperframes-cli','hyperframes-registry','website-to-hyperframes'}
def keep(i):
    if i['r']=='nateherkai/herk-edit-kit': return i['p'].startswith('.claude/skills/') and i['n'] not in UP
    if i['r']=='heygen-com/hyperframes': return i['p'].startswith('skills/')
    if i['r']=='huggingface/hf-mcp-server': return False
    if i['r']=='huggingface/skills' and '.cursor-plugin' in i['p']: return False
    if i['r']=='huggingface/upskill' or i['r']=='huggingface/funes': return False
    if i['r']=='Significant-Gravitas/AutoGPT': return i['p'].startswith('autogpt_platform/catalog/')
    if i['r']=='deepseek-ai/deepseek-harness' and i['p'].startswith('snapshots/'): return False  # test fixtures
    if i['r']=='google-gemini/gemini-cli': return False
    if i['r'] in ('Donchitos/Claude-Code-Game-Studios','walidboulanouar/n8n-claude-code-template','nocodehack/animation-engine'): return i['p'].startswith(('.claude/skills/','.claude/agents/'))  # its .claude folder is the product
    if i['p'].startswith('.') and not i['p'].startswith('.claude-plugin'): return i['r']=='nateherkai/herk-edit-kit' and i['p'].startswith('.claude/skills/')
    return True
it=[i for i in it if keep(i)]
it.append(dict(n='Hugging Face MCP Server',d='Official Hugging Face MCP server: connect your agent to the Hub (models, datasets, Spaces, papers) and thousands of Gradio AI apps. Available as a Claude connector.',t='MCP server',r='huggingface/hf-mcp-server',p=''))
it=[i for i in it if (not i['p'].startswith('.claude/') or i['r'] in ('nateherkai/herk-edit-kit','Donchitos/Claude-Code-Game-Studios','walidboulanouar/n8n-claude-code-template','nocodehack/animation-engine')) and 'example-plugin' not in i['p'] and 'template' not in i['n'].lower()]
PRI=['anthropics/skills','anthropics/knowledge-work-plugins','anthropics/claude-for-legal','modelcontextprotocol/servers','obra/superpowers','mattpocock/skills','wshobson/agents','VoltAgent/awesome-claude-code-subagents','gamedev-skills/awesome-gamedev-agent-skills','Illyism/seo-skills','OthmanAdi/planning-with-files','Leonxlnx/taste-skill','ibelick/skills','mattpocock/cookout','msitarzewski/agency-agents','nextlevelbuilder/ui-ux-pro-max-skill','garrytan/gstack','cloudflare/security-audit-skill','mvanhorn/last30days-skill','coreyhaines31/marketingskills','emilkowalski/skills','Imbad0202/academic-research-skills','obsidianmd/obsidian-skills','phuryn/pm-skills','google/elephant-goldfish-model','op7418/guizang-ppt-skill','Vincentwei1021/video-shotcraft','elementalsouls/Claude-BugHunter','JimLiu/baoyu-skills','Yuan1z0825/nature-skills','KKKKhazix/khazix-skills','alchaincyf/nuwa-skill','alchaincyf/huashu-design','lemomo-ai/lemo-opuscar','latent-spaces/brag','titanwings/distilly','coreyhaines31/makerskills','garrytan/gbrain','phuryn/product-engineering','phuryn/work-humanizer','hardikpandya/stop-slop','duckdb/duckdb-skills','Parcha-ai/parcha-skills','LearnPrompt/awesome-seedance','nateherkai/scroll-craft','RinDig/icm-architect','heygen-com/hyperframes','nateherkai/herk-edit-kit','huggingface/skills','huggingface/pwc-cli','huggingface/transformers-to-mlx','huggingface/hf-mcp-server','addyosmani/agent-skills','DietrichGebert/ponytail','JuliusBrussee/caveman','pbakaus/impeccable','HKUDS/CLI-Anything','K-Dense-AI/scientific-agent-skills','mukul975/Anthropic-Cybersecurity-Skills','zhaoxuya520/reverse-skill','humanlayer/skills','blader/humanizer','ayghri/i-have-adhd','cathrynlavery/diagram-design','tt-a1i/archify','virgiliojr94/book-to-skill','jakubkrehel/make-interfaces-feel-better','JetBrains/go-modern-guidelines','remotion-dev/remotion','Graphify-Labs/graphify','Panniantong/Agent-Reach','DeadInternetStudios/100x-engineer-skill','xikhar/papercraft','xikhar/pixelcore','doorlessai/explainer-video','scrolltide/ai-studio-skill','Moh4696/inkworks-skill','Jaksenc/icon-design','JamesDimachkie/make-the-film','maobao-ai/banana3-25d-parallax','papapitufo/atlas','erkamyaman/safe-anything','erkamyaman/rea-games','EL4CTEO/fast-anything','gogoymh/ontology-anything','sybil-solutions/skill-distill','forguse/ref-to-pptx-skill','wrong-nebula/sculta','openartifactsai/open-artifacts','clipy-recorder/clipy','KnowifyLab/Understand-Anything','AgriciDaniel/claude-seo','vercel-labs/agent-skills','Nutlope/hallmark','googleworkspace/cli','iOfficeAI/OfficeCLI','teng-lin/notebooklm-py','code-yeongyu/oh-my-openagent','career-ops-hq/career-ops','alibaba/open-code-review','hugohe3/ppt-master','usestrix/strix','citrolabs/ego-lite','blotato/contentskills','fahniazz/claude-shorts-skills','SamuelZ12/research-sources','TiElixir/blender-anything','Intelfy-Co/virality-skills','kunchenguid/reav','CharlieDreemur/Anyone3D','amElnagdy/design-hillclimb','shino369/live2d-from-image','maobao-ai/banana3-3d-poster','cayden970207/nb3-pixel-scene-craft','ZeeMaicee/project-blueprint','ndragun92/gamedev-craft','danielwh2/ply2d','nexu-io/opentv','liliMozi/pathfinder','ycwdjb599-hub/anime-character-studio','vbc-official/vn-tmdt-compliance','IdentityCop/car-negotiation-skill','microsoft/SkillOpt','muratcankoylan/Agent-Skills-for-Context-Engineering','larksuite/cli','backnotprop/plannotator','OrchestratorInc/agent-orchestrator','yusufkaraaslan/Skill_Seekers','genspark-ai/genoffice','jakubkrehel/skills','patch-gg/pixelfx','Ryze-AI-Adgent/open-seo-mcp-claude-skills','zubair-trabzada/geo-seo-claude','doorlessai/stickman-video-director','chuspeeism/dashi-ppt-skill','AgriciDaniel/claude-ads','nicobailon/visual-explainer','Agents365-ai/drawio-skill','tradermonty/claude-trading-skills','rehan-remade/universal-modder','Gentleman-Programming/gentle-ai','remotion-dev/skills','kaankiziltug/logo-design-skill','tryatlas/atlas','SimoneAvogadro/android-reverse-engineering-skill','alchaincyf/huashu-art-motion','tigerless-labs/autoharness','op7418/guizang-social-card-skill','haydenschmitty/floorplan','eternityspring/shuohao-skills','htdt/godogen','walidboulanouar/agent-aware','walidboulanouar/loop-engineering','walidboulanouar/define-done','walidboulanouar/pin-guard','walidboulanouar/telemetry-guard','walidboulanouar/vault-organizer','walidboulanouar/anti-ai-slop','walidboulanouar/n8n-claude-code-template','walidboulanouar/jev-agent-kit','walidboulanouar/marches-du-maroc-mcp','DeadInternetStudios/unslop-godot','Atharvsinh-codez/REA-Web','1314521gjy/engine-tuning-kit','DanteboIz420/immersive-section-skill','andyhuo520/ink-in-motion','jiajinchen211320-alt/muse-hot-dance-director','Newzil-git/3DWorldBuilding.skill','JuneYaooo/rea-video','tw93/Waza','QingYunA/answer-me-with-html','s1dashu/ip-as-logo-skill','SawyerHood/dev-browser','sergebulaev/linkedin-skills','browser-act/skills','Q00/ouroboros','Appllama/appllama-skills','zenstory-ai/drama-skills','Manavarya09/design-extract','jangviktor-web/nihaixia','plannotator/effective-html','nowork-studio/notfair-plugin','samber/cc-skills-golang','nyldn/claude-octopus','gotalab/cc-sdd','alchaincyf/huashu-motion','Owl-Listener/designer-skills','himself65/finance-skills','wondelai/skills','oil-oil/oil-motion','zilliztech/memsearch','Bndrwe/bob','kangarooking/cangjie-skill','AlphaGBM/skills','cocoindex-io/cocoindex-code','tonyzedginidze/svgdiagram','xiaoguo123456/qc-meteo','DrHazemAli/well-architected','Correr-Zhou/code2image-master','JLSteenwyk/iris','guojinchuan22-glitch/advisor-writing','37800556-boop/product-story-skill','EverMind-AI/EverOS','Leonxlnx/cinetic','qybaihe/skyphone','systoai-design/astra-animation','Bndrwe/andrewframes','Return7-T/hd2d-world-builder','Motionsites-AI/walk-in-skill','chen9965/skillblock','nocodehack/animation-engine','YILING0013/character-rig-craft','nyosegawa/muse-talk','aktor-lab/weight-xray','arthcc/agente-de-vagas','AIScientists-Dev/academic-humanizer','HyunSeob/droidpod','atharvamhaske/viral-hook-launch','aminulzisan/kinetic-reel-editor','CaoGongce02/insight-research-skills','0xkernveil/BloodDB','NVlabs/nanolize','adaptyteam/paywall-expert','aimrdy/dotta-experiments','glm02/arbre-genealogique','zkilxx/bawan-muse-companion','justianbuilds/OpenPersonGS','HKUDS/Vibe-Trading','0x0funky/agent-sprite-forge','HKUDS/nanobot','HKUDS/Game-Anything','HKUDS/ViMax','HKUDS/AI-Trader','HKUDS/DeepCode','HKUDS/ClawTeam','Motionsites-AI/cinematic-scroll','gokayfem/conceptual-smooth-rigging','Serion89/gamedev','Aaryan6/ai-video-library','cayden970207/nb3-pixel-craft','hungphamwp/bo-anh-dien-anh-ai','bikinmotion/bloodmotion','lishanglong90/koubou-video-edit','typeu910722-gife/nvidia-simready-3d','TeacherXuAI/room-planner-3d','fournarin/claymation','lonely-dance-lab/viral-topic-distill','samyin999/busy-clawd','farrashaykar/not-just-x','boraiks/illustrate','nuyoah-ai-works/kling45-anime-director','starl3xx/ethical-genealogy-agent-kit','ESRHENG/ai-science-studio','conorbronsdon/avoid-ai-writing','rileycx/better-microcopy','anomalyco/bleed','lusor-ai/phone-cli','Muurrphy/digitize-home','frankchu91/elemental-agent-skills','una/unslop-ui','ghostayame/data-broker-opt-out-skill','ihong-he/ai-couple-space','kkmookhey/outpace','DeadInternetStudios/wet-pixels','LeoBernazzoli/co-op','xraymemory/shrooms.md','sanskarprajapati/claude-2D-animation','sanskarprajapati/free-heygen-avatar','f/face-3d-skill','codesiddhant/3d-animator-lite','erkamyaman/rust-anything','yasirnoori/unslop-dashboard','sunmodza/picgrep','dhh/hctl','xiao-saku/xsaku-astra63-modeling','lutfur-rahman-build/ai-talking-head-reel-editor','PestoPost/claude-marketing-skills','dososo/blcaptain-book-pages','alirezarezvani/claude-skills','google/skills','android/skills','google-labs-code/stitch-skills','forcedotcom/sf-skills','janestreet/agent_skills','Donchitos/Claude-Code-Game-Studios','EL4CTEO/blender-skills','kajisho5/ffmpeg-skill','MengTo/Skills','ConardLi/garden-skills','Jeffallan/claude-skills','Orchestra-Research/AI-Research-SKILLs','wanshuiyin/Auto-claude-code-research-in-sleep','deanpeters/Product-Manager-Skills','ljagiello/ctf-skills','Ryze-AI-Adgent/marketing-engineering-skills','scenario-labs/skills','t3dotgg/tstack','backnotprop/pstack','revfactory/harness','heydamir/unslop','nidhinjs/prompt-master','wheresryan22/anatomy','HKUSTDial/Supervisor-Skills','zenstory-ai/oh-story','benjitaylor/skills','rebelytics/one-skill-to-rule-them-all','ScrapeCreators/social-media-research-skills','alchaincyf/darwin-skill','Significant-Gravitas/AutoGPT','n8n-io/n8n','deepseek-ai/deepseek-harness','TauricResearch/TradingAgents','D4Vinci/Scrapling','anthropics/claude-plugins-official','openai/plugins','cursor/plugins','nexu-io/open-design','anthropics/financial-services','affaan-m/ECC','github/awesome-copilot','garrytan/gskills']
g=collections.defaultdict(list)
for i in it: g[(i['t'],i['n'].lower())].append(i)
# Same type and name is not enough to call two items copies: generic names (setup, capture, review)
# are reused for different skills. Items merge only when their descriptions or contents also match;
# the highest-ranked repo in PRI keeps the entry and the copies are listed under 'also'.
WORD=re.compile(r"[a-z0-9]{3,}")
STOP=set("the and for with that this use when you your are from into any can its not but all has have will what how who their them then than also only more most some such each other about using used uses".split())
def words(t): return {w for w in WORD.findall((t or '').lower()) if w not in STOP}
def jac(a,b): return len(a&b)/len(a|b) if a and b else 0.0
def same(a,b):
    if jac(a['_dw'],b['_dw'])>=0.2: return True
    return jac(a['_bw'],b['_bw'])>=0.25
out=[]
for k,v in g.items():
    v.sort(key=lambda i:PRI.index(i['r']))
    for i in v: i['_dw'],i['_bw']=words(i['d']),words(i.get('b',''))
    groups=[]
    for i in v:
        for gr in groups:
            if same(gr[0],i): gr.append(i); break
        else: groups.append([i])
    for gr in groups:
        m={x:y for x,y in gr[0].items() if not x.startswith('_')}
        m['also']=sorted({i['r'] for i in gr[1:]}-{m['r']}); out.append(m)
T=[
("React & Next.js",r"react|next\.?js|remix\b|jsx"),
("Vue, Angular, Svelte",r"\bvue|nuxt|angular|svelte"),
("Frontend & CSS",r"front-?end|\bcss\b|tailwind|\bhtml\b|web ?app|accessib|a11y|browser ui|web component|landing page|website"),
("TypeScript & Node",r"typescript|javascript|node\.?js|\bdeno\b|\bbun\b|\bnpm\b"),
("Python",r"python|django|fastapi|flask|pydantic|pandas|pytest|\buv\b"),
("Go",r"\bgo\b(?! (to|through|back|over|beyond|live))|golang"),
("Rust",r"\brust\b|cargo"),
("Java & Kotlin",r"\bjava\b|kotlin|spring ?boot|\bjvm\b|gradle|maven"),
("C# & .NET",r"c#|\.net\b|dotnet|asp\.net|blazor|csharp|\bmaui\b"),
("PHP & Laravel",r"\bphp\b|laravel|symfony|wordpress|drupal"),
("Ruby & Rails",r"\bruby\b|\brails\b"),
("Swift & iOS",r"\bswift|\bios\b|xcode|apple platform"),
("Mobile & Flutter",r"android|flutter|\bdart\b|react native|mobile app|\bmobile\b"),
("C, C++ & embedded",r"c\+\+|\bcpp\b|embedded|firmware|microcontroller|arduino|\bclang|cmake"),
("AWS",r"\baws\b|amazon web|lambda|cloudformation|\bcdk\b|bedrock"),
("Azure",r"azure|bicep|\bentra\b|microsoft fabric"),
("Google Cloud & Firebase",r"\bgcp\b|google cloud|firebase|bigquery|cloud run|vertex"),
("Docker & Kubernetes",r"docker|kubernetes|\bk8s\b|helm|container"),
("Terraform & IaC",r"terraform|pulumi|ansible|infrastructure.as.code|\biac\b"),
("DevOps & CI/CD",r"ci/cd|github actions|\bci\b|deploy|devops|gitops|\bsre\b|observab|monitor|incident|on-?call"),
("Git & GitHub",r"\bgit\b|github|gitlab|pull request|\bprs?\b|commit|branch"),
("Databases & SQL",r"\bsql|postgres|mysql|database|mongo|redis|supabase|sqlite|prisma|\borm\b|qdrant|vector (db|store|search)|schema migration|cosmos ?db|snowflake"),
("Data & analytics",r"data (engineer|scien|pipeline|analy)|\betl\b|analytics|dashboard|spark|\bdbt\b|airflow|jupyter|notebook|power ?bi|kusto|\bkql\b"),
("AI, LLM & prompts",r"\bllms?\b|\brag\b|prompt|embedding|machine learning|\bml\b|mlops|fine-?tun|langchain|ai engineer|\bai\b|openai|claude api|anthropic|agent sdk|copilot sdk|\bevals?\b"),
("MCP",r"\bmcp\b|model context protocol"),
("Agent workflows & memory",r"subagent|sub-agent|multi-agent|orchestrat|agent team|\bmemory\b|context window|context engineering|skill[- ](creator|author)|claude\.md|agents\.md|token (usage|budget|saving)|long-running"),
("Security",r"securi|vulnerab|owasp|authenticat|authoriz|oauth|pentest|penetration|threat|secrets?\b|complian|privacy|gdpr|malware|forensic|exploit|\bsoc\b|incident response"),
("Testing & QA",r"\btest|tdd|\bqa\b|playwright|cypress|jest|vitest|\be2e\b|quality assurance"),
("Code review & refactoring",r"review|refactor|lint|clean code|simplif|tech(nical)? debt|code quality|modernization|migrat"),
("Debugging & performance",r"debug|performance|profil|latency|memory leak|root cause|speed ?up|faster|bottleneck|slow|optimi[sz](e|ation) (of )?(performance|speed|quer|bundle|load)|web vitals"),
("APIs & backend",r"\bapis?\b|restful|rest api|graphql|grpc|backend|back-end|microservice|webhook|endpoint"),
("Architecture & planning",r"architect|design doc|\badrs?\b|implementation plan|planning|\bplan\b|\bspecs?\b|specification|requirements|\bprd\b|roadmap|brainstorm"),
("Docs, PDF & Office",r"\bpdf\b|docx|word document|pptx|powerpoint|xlsx|excel|spreadsheet|documentation|readme|changelog|slides|slide deck|presentation|diagram|mermaid"),
("Design & UI/UX",r"\bui\b|\bux\b|figma|branding|\bbrand\b|visual design|interface design|user interface|art direction|typography|colou?r palette|design system|web design|graphic design|landing page|layout|animation|polish"),
("Writing & content",r"copywrit|\bblog|article|newsletter|content (writing|strategy|creation|marketing)|editorial|prose|tone of voice|humaniz|essay|storytelling|proofread|ghostwrit"),
("SEO & marketing",r"\bseo\b|marketing|growth|\bads?\b|social media|campaign|keyword|backlink|schema markup"),
("Business & product",r"product manag|business|sales|financ|legal|startup|customer|pricing|strateg|\bhr\b|recruit|\bcrm\b|invoice|account(ing|ant)|investor"),
("Hugging Face",r"hugging ?face|\bhf[ -]|\bhf\b|gradio|transformers|\btrl\b|diffusers|zerogpu|trackio|\bspaces?\b.*\bhub\b|\bhub\b"),
("Video & media",r"\bvideo|reels?\b|shorts\b|youtube|footage|motion graphic|caption|b-roll|audio|podcast|hyperframes|remotion|gsap|animation"),
("Game dev",r"\bgames?\b|godot|unity|unreal|roblox|gamedev|sprite|shader"),
("Blockchain & web3",r"blockchain|web3|solidity|smart contract|defi|ethereum"),
("Science & research",r"scientific|\bscience|\bmath|proofs?\b|academic|biolog|chemi|physics|statistic|literature review|research paper|protein|metabol|genom|ligand|molecul|clinical|bioinformatic|pubmed|\bcells?\b|enzyme"),
]
C=[(n,re.compile(p,re.I)) for n,p in T]
for i in out:
    s=i['n'].replace('-',' ')+' '+i['d']
    nm=i['n'].replace('-',' ').replace('_',' '); ds=i['d']; bd=(i.get('b') or '')[:2600]
    sc=[]
    for n,c in C:
        x=3*len(c.findall(nm))+2*min(len(c.findall(ds)),2)
        hb=len(c.findall(bd)); x+= (min(hb,4)*0.5 if hb>=2 else 0)
        if x>=2: sc.append((x,n))
    sc.sort(key=lambda z:-z[0])
    i['g']=[n for _,n in sc[:5]] or ['General']
    p=i['p']
    i['u']=('blob/HEAD/'+p) if p.endswith('.md') and not p.endswith('SKILL.md') else 'tree/HEAD/'+(p.rsplit('/',1)[0] if p.endswith('SKILL.md') else p)
    if i['n']=='icm-architect': i['g']=['Agent workflows & memory','Architecture & planning']
    if i['r'].startswith('huggingface/') and 'Hugging Face' not in i['g']: i['g'].append('Hugging Face')
    if p=='SKILL.md' or p=='': i['u']=''
    del i['p']
out.sort(key=lambda i:(i['n'].lower()))
json.dump(out,open(sys.argv[2],'w'),ensure_ascii=False,separators=(',',':'))
cc=collections.Counter(t for i in out for t in i['g']); print(len(out)); print(cc.most_common())
print(collections.Counter(i['t'] for i in out))
import random; random.seed(3)
for i in random.sample(out,12): print(i['n'],'|',i['g'],'|',i['d'][:90])
