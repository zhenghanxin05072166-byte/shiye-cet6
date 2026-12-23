'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const E=s=>String(s??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));
const icons={
 headphones:'<path d="M3 14v-3a9 9 0 0 1 18 0v3M3 13a2 2 0 0 1 2-2h2v9H5a2 2 0 0 1-2-2zm18 0a2 2 0 0 0-2-2h-2v9h2a2 2 0 0 0 2-2z"/>',
 book:'<path d="M2.5 4.5c3.7-.6 6.8.3 9.5 2.5 2.7-2.2 5.8-3.1 9.5-2.5v14C18 18 14.7 19 12 21c-2.7-2-6-3-9.5-2.5zM12 7v14"/>',
 language:'<path d="M2 5h11M7 3v2m4 0c-.6 5-3.5 8.5-8 10m1.5-7c1.2 2.5 3.5 4.8 6 6M13 21l4.5-11L22 21m-7.8-3h6.4"/>',
 pen:'<path d="m14 5 5 5M3 21l5-1 12-12a2.1 2.1 0 0 0-5-5L3.8 15.8zM12 21h9"/>',
 archive:'<rect x="3" y="4" width="18" height="5" rx="1.3"/><path d="M4.5 9v11h15V9M9 13h6"/>',
 bookmark:'<path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4z"/>',
 bookmarkPlus:'<path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4zM9 9h6m-3-3v6"/>',
 database:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v7c0 4 16 4 16 0V5M4 12v6c0 4 16 4 16 0v-6"/>',more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',workspace:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18m-12 0v11"/>',
 menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9.6 8.8a2.5 2.5 0 1 1 3 2.5c-.6.2-.8 1-.8 2M12 16.8h.01"/>',play:'<path d="m8 5 11 7-11 7z" fill="currentColor" stroke-linejoin="round"/>',pause:'<path d="M8 5v14m8-14v14" stroke-width="3.8"/>',back5:'<path d="M4 10a8 8 0 1 1 1.1 7.3M4 5v5h5"/><path d="M14 8.5h-3l-.35 3h1.6a2 2 0 1 1-1.9 2.9" stroke-width="1.3"/>',forward5:'<path d="M20 10a8 8 0 1 0-1.1 7.3M20 5v5h-5"/><path d="M13.8 8.5h-3l-.35 3H12a2 2 0 1 1-1.9 2.9" stroke-width="1.3"/>',
 panel:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M14 4v16m2.5-11H19m-2.5 3H19"/>',file:'<path d="M5 3h9l5 5v13H5zM14 3v6h5M8 13h8m-8 4h6"/>',list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.1m-.1 6h.1M3 18h.1" stroke-width="2"/>',wave:'<path d="M3 10v4m4-8v12m5-16v20m5-16v12m4-8v4"/>',check:'<path d="m4 12 5 5L20 6"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',folder:'<path d="M2 8V5h7l2 3h11l-2 12H3z"/>',external:'<path d="M14 3h7v7m0-7-11 11m0-9H4v15h15v-6"/>',arrow:'<path d="m9 5 7 7-7 7"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',upload:'<path d="M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5"/>',download:'<path d="M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5"/>',copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>',eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="2.5"/>',refresh:'<path d="M20 7a8 8 0 1 0 .3 9M20 3v5h-5"/>',cards:'<path d="m3 13 9 5 9-5m-18 4 9 5 9-5M3 8l9-5 9 5-9 5z"/>',trash:'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15m-9 4v7m4-7v7"/>',search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',clip:'<path d="m8 15 7-7a2 2 0 0 1 3 3l-8 8a4 4 0 0 1-6-6l9-9a5 5 0 0 1 7 7l-8 8"/>',note:'<path d="M4 3h16v13l-5 5H4zM14 21v-6h6M8 7h8M8 11h6"/>',keyboard:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M7 14h10"/>',spark:'<path d="m12 3 1.6 5.6L19 11l-5.4 2.3L12 19l-1.6-5.7L5 11l5.4-2.4zM20 2v4m-2-2h4"/>',pin:'<path d="m15 3 6 6-3 1-3 5-3-3-6 7m3-12 5-3z"/>',link:'<path d="m10 14 4-4m-6 4-2 2a3 3 0 0 0 4 4l4-4m-4-8 4-4a3 3 0 0 1 5 5l-2 2"/>',volume:'<path d="M4 8h4l5-4v16l-5-4H4zM16 8c2 2 2 6 0 8m3-11c4 4 4 10 0 14"/>'
};
function ic(name){return `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${icons[name]||icons.file}</svg>`}
const defs={listening:{n:"听力精练",short:"听力",en:"LISTENING",i:"headphones",desc:"先听一遍，再打开双语原文，回听没听清的地方。"},reading:{n:"阅读精读",short:"阅读",en:"READING",i:"book",desc:"点词或划选难句，按需查看译文，把值得再读的表达留下。"},translation:{n:"翻译练习",short:"翻译",en:"TRANSLATION",i:"language",desc:"从中文原文开始，完成英译后生成 AI 评分提示词。"},writing:{n:"作文练习",short:"作文",en:"WRITING",i:"pen",desc:"围绕题目写一篇英文作文，结合范文和 AI 反馈修改。"},archive:{n:"练习材料",short:"真题",en:"STUDY LIBRARY",i:"archive",desc:"按专项挑选一篇练习，或导入自己的材料。"},review:{n:"我的复习库",short:"复习库",en:"REVIEW",i:"bookmark",desc:"回忆词义和句意，再回到最初遇见它的地方。"},paper:{n:"真题工作台",short:"真题",en:"PAST PAPER",i:"file",desc:""}};
const modules=["listening","reading","translation","writing"],moduleSet=new Set(modules);
let imported=[],route=Object.hasOwn(defs,state.route)?state.route:"listening",paperId=state.paperId||"",drawerOpen=false,showTranscriptZh=true,followAudio=true,allZh=false,rowZh=new Set(),lookup=null,selection=null,quizSession=null,loadingPaper="",sourceMessage="",previewPaper=false;
let transcriptWord=null;
const examById=new Map((window.CET_CATALOGUE||[]).map(p=>[p.id,p]));
const original=window.CET_CONTENT||{listening:[],reading:[],translation:[],writing:[]};
const paperBank=window.CET_PAPER_BANK||{};
const stockLessons=new Map();
for(const m of modules){
  for(const l of original[m]||[])stockLessons.set(l.id,{...l,module:m});
  for(const paper of Object.values(paperBank))for(const l of paper[m]||[])stockLessons.set(l.id,l);
}
let lessonsById,lessonsByModule,lessonsByPaper;
function indexLessons(){
  const rows=new Map(stockLessons);
  for(const saved of imported){
    const base=stockLessons.get(saved.id);
    if(!base?.paperId){rows.set(saved.id,saved);continue}
    const l={...base,...saved};
    const hasText=saved.segments?.length||saved.questions?.length||saved.prompt;
    const same=base.sourceUrl===saved.sourceUrl||!hasText;
    if(same){
      for(const k of ["questions","segments"])if(!l[k]?.length&&!(k==="segments"&&saved.userCues))l[k]=base[k];
      for(const k of ["prompt","audio","model"])if(!l[k]&&base[k])l[k]=base[k];
      if(saved.questions?.length)l.questions=saved.questions.map((q,i)=>{
        const original=base.questions?.[i];
        if(!original||q.options?.length!==original.options.length||!q.options.every(s=>original.options.includes(s)))return q;
        const answer=Number.isInteger(q.answer)&&q.answer>=0?q.answer:q.options.indexOf(original.options[original.answer]);
        return {...q,number:q.number??original.number,answer:answer>=0?answer:null,stem:/^第\s*\d+\s*题/.test(q.stem||"")?original.stem:q.stem||original.stem};
      });
      if(saved.segments?.length&&!saved.userCues)l.segments=saved.segments.map(s=>{
        const equivalent=base.segments?.find(t=>(s.en&&s.en===t.en)||(s.zh&&s.zh===t.zh));
        return equivalent?{...equivalent,...s,en:s.en||equivalent.en,zh:s.zh||equivalent.zh}:s;
      });
    }
    // Previously saved questions and paragraph indices remain addressable by the original ID.
    const older=same?l:saved;
    const short=(base.questions?.length||0)>(older.questions?.length||0)||
      (base.segments?.length&&!older.segments?.length)||(base.prompt&&!older.prompt);
    const fingerprint=x=>String(x.prompt||x.segments?.[0]?.en||x.segments?.[0]?.zh||x.questions?.[0]?.options?.join(" ")||"")
      .toLowerCase().replace(/[\s\p{P}]/gu,"").slice(0,100);
    if(short||(!same&&fingerprint(saved)!==fingerprint(base))){
      const alternate=base.id+"-builtin";
      if(!rows.has(alternate))rows.set(alternate,{...base,id:alternate});
      rows.set(saved.id,{...older,previousEdition:true});
    }else rows.set(saved.id,older);
  }
  lessonsById=rows;lessonsByModule=new Map(modules.map(m=>[m,[]]));lessonsByPaper=new Map();
  for(const l of rows.values()){
    lessonsByModule.get(l.module)?.push(l);
    if(l.paperId){
      if(!lessonsByPaper.has(l.paperId))lessonsByPaper.set(l.paperId,[]);
      lessonsByPaper.get(l.paperId).push(l);
    }
  }
}
indexLessons();
const aud=$("#audio"),main=$("#main"),drawer=$("#transcript"),dlg=$("#dialog");
const fmtTime=v=>{const n=Math.max(0,Math.floor(Number(v)||0));return `${String(Math.floor(n/60)).padStart(2,"0")}:${String(n%60).padStart(2,"0")}`};
const safeWeb=url=>{try{const u=new URL(url);return ["https:","http:"].includes(u.protocol)?u.href:""}catch{return ""}};
const external=(url,label)=>safeWeb(url)?`<a class="source-link" href="${E(safeWeb(url))}" target="_blank" rel="noopener noreferrer">${E(label)} ${ic("external")}</a>`:"";
function button(action,label,icon="",cls="btn",attrs=""){return `<button type="button" class="${cls}" data-act="${action}" ${attrs}>${icon?ic(icon):""}${E(label)}</button>`}
function ib(action,label,icon,attrs="",cls="icon-btn"){return `<button type="button" title="${E(label)}" aria-label="${E(label)}" class="${cls}" data-act="${action}" ${attrs}>${ic(icon)}</button>`}
function listFor(m){return lessonsByModule.get(m)||[]}
function paperLessons(id){return lessonsByPaper.get(id)||[]}
function current(m=route){return pickId(m,state.selected[m])||listFor(m)[0]}
function pickId(m,id){const l=lessonsById.get(id);return l?.module===m?l:undefined}
function paperName(p){return p?`${p.year}年${p.month}月 · 第${p.set}套`:"六级真题"}
function originName(l){return l?.source||"自导材料"}
function menu(){const item=k=>`<button class="nav-link ${(route==="paper"?"archive":route)===k?"active":""}" data-act="route" data-route="${k}" ${((route==="paper"?"archive":route)===k)?'aria-current="page"':""}>${ic(defs[k].i)}<span>${defs[k].n}</span>${k==="review"?`<span class="count">${state.marks.length}</span>`:""}</button>`;$("#nav").innerHTML=`<div class="nav-group"><p class="nav-label">专项练习</p>${modules.map(item).join("")}</div><div class="nav-group"><p class="nav-label">我的学习</p>${["archive","review"].map(item).join("")}</div>`}
function heading(k,act){const p=defs[k];return `<div class="page-heading"><div><div class="overline" lang="en">${p.en}</div><h1>${k==="paper"?E(paperName(examById.get(paperId))):p.n}</h1>${p.desc?`<p>${p.desc}</p>`:""}</div>${act||""}</div>`}
function toast(msg){const el=$("#toast");el.textContent=msg;el.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>el.hidden=true,2750)}
function modal(title,html){hideSelection();$("#dialog-content").innerHTML=`<div class="dialog-top"><h2 id="dialog-title">${E(title)}</h2>${ib("close-modal","关闭","close")}</div><div class="dialog-body">${html}</div>`;if(!dlg.open)dlg.showModal()}
function dismiss(){if(dlg.open)dlg.close()}
function hideSelection(){document.querySelector(".selection-pop")?.remove();selection=null}
function chooseFile(accept,callback){const picker=$("#pick-file");picker.value="";picker.accept=accept;picker.onchange=()=>{const file=picker.files[0];if(file)Promise.resolve().then(()=>callback(file)).catch(e=>toast(e.message||"文件打开失败"))};picker.click()}
function updateImports(lessons){const byId=new Map(imported.map(x=>[x.id,x]));for(const l of lessons)byId.set(l.id,l);imported=[...byId.values()];indexLessons()}
function closeNav(){$("#sidebar").classList.remove("open");$("#navScrim").hidden=true}
function navigate(next,id="",targetPaper=""){
  if(!Object.hasOwn(defs,next))return;
  dismiss();closeNav();hideSelection();if(route==="listening"&&(next!==route||id&&id!==current()?.id))rememberAudio();
  drawerOpen=false;transcriptWord=null;drawer.hidden=true;allZh=false;rowZh.clear();if(next==="paper"){if(paperId!==targetPaper)sourceMessage="";paperId=targetPaper||paperId;state.paperId=paperId;previewPaper=false}if(next!=="review")quizSession=null;
  route=next;state.route=next;if(id&&moduleSet.has(next))state.selected[next]=id;if(moduleSet.has(next)&&current()){state.selected[next]=current().id;state.visited[current().id]=Date.now()}persist();render();window.scrollTo(0,0);
}
function render(){if(route==="paper"&&!examById.has(paperId))route="archive";menu();$("#crumb").textContent=defs[route].n;document.title=`${defs[route].n} · 拾页六级研习室`;if(moduleSet.has(route))renderPractice();else if(route==="review")renderReview();else if(route==="archive")renderArchive();else renderPaper();syncAudio();if(drawerOpen)renderDrawer()}
function emptyState(icon,title,desc,actions=""){return `<div class="empty"><div class="round-icon">${ic(icon)}</div><h3>${E(title)}</h3><p>${E(desc)}</p><div class="center-actions">${actions}</div></div>`}
function marksFor(l){return state.marks.filter(m=>m.lessonId===l?.id)}
function tokenise(s,l,forListening=false){
  const attributes=forListening?' role="button" tabindex="0" data-act="pick-transcript-word"':"";
  const words=new Set(marksFor(l).filter(m=>m.type==="单词").map(m=>m.text.toLowerCase()));return String(s||"").split(/([A-Za-z]+(?:['’\-][A-Za-z]+)*)/g).map((t,i)=>i%2?`<span class="word${words.has(t.toLowerCase())?" is-saved":""}" data-word="${E(t)}"${attributes}>${E(t)}</span>`:E(t)).join("")}
function addMark(m,quiet=false){
  const norm=s=>String(s||"").trim().replace(/\s+/g," ").toLowerCase();const key=[m.lessonId,m.index,m.type,norm(m.text)].join("~");const found=state.marks.find(v=>v.key===key);if(found){if(m.meaning)found.meaning=m.meaning;persist();if(!quiet)toast("这条词句已在复习库中");return found}
  const record={...m,id:globalThis.crypto?.randomUUID?.()||`mark-${Date.now()}-${Math.random().toString(36).slice(2)}`,key,mastered:false,created:Date.now()};state.marks.unshift(record);persist();if(!quiet)toast("已加入复习库");return record
}
function reviewMeaning(m,fallback="尚未填写释义"){if(m.note||m.meaning)return m.note||m.meaning;if(m.contextOther)return m.text===m.context?m.contextOther:`整句对照：${m.contextOther}`;return fallback}
function sourceAttributes(l,i,lang){return `data-context="${i}" data-lang="${lang}" data-lesson="${E(l.id)}"`}
function findMeaning(l,text){const t=text.toLowerCase().replace(/[’]/g,"'");const words=Object.fromEntries(Object.entries(l.words||{}).map(([k,v])=>[k.toLowerCase(),v]));return words[t]||words[t.replace(/ies$/,"y")]||words[t.replace(/(?:es|s)$/,"")]||Object.values(original).flat().map(x=>x.words?.[t]).find(Boolean)||""}
function makeLookup(l,index,text,lang,type,customCtx){
  const seg=l.segments?.[index]||{};const orig=lang==="zh"?seg.zh:seg.en;const opp=lang==="zh"?seg.en:seg.zh;const exact=String(text).trim()===String(orig||"").trim();
  const kind=type||(lang==="en"&&/^[A-Za-z]+(?:['’\-][A-Za-z]+)*$/.test(text)?"单词":exact||/[.!?。！？]$/.test(text.trim())?"句子":"短语");
  return {lessonId:l.id,module:route,lessonTitle:l.title,source:originName(l),paperId:l.paperId||"",index,type:kind,text:text.trim(),meaning:(exact?opp||"":lang==="en"&&kind==="单词"?findMeaning(l,text):"")||cachedTranslation(text,lang),context:customCtx||orig||"",contextOther:opp||"",lang,start:Number.isFinite(seg.start)?seg.start:route==="listening"&&aud.readyState>=1&&position()>0?position():null,timeKind:Number.isFinite(seg.start)?"原文起点":"收藏时刻"}
}
function openLookup(m,show=false){if(!m?.text)return;if(route==="listening"&&!aud.paused)aud.pause();lookup=m;const link=m.lang==="zh"||m.type!=="单词"?`https://translate.google.com/?sl=${m.lang==="zh"?"zh-CN":"en"}&tl=${m.lang==="zh"?"en":"zh-CN"}&text=${encodeURIComponent(m.text)}&op=translate`:`https://www.bing.com/dict/search?q=${encodeURIComponent(m.text)}`;
  modal("词句标记",`<p class="review-meta"><span class="tag">${E(m.type)}</span>${E(m.source)} · ${E(m.lessonTitle)}</p><div class="lookup-title line-gap">${E(m.text)}</div>${m.context&&m.context!==m.text?`<div class="lookup-context">${E(m.context)}</div>`:""}<div id="lookup-answer" ${show?"":"hidden"}>${m.meaning?`<p class="lookup-answer">${E(m.meaning)}</p>`:`<p class="hint-line">${m.contextOther?`整句对照：${E(m.contextOther)}`:"这条词句还没有配套释义。"}</p>`}<div class="linklist">${!m.meaning?button("translate-lookup","在线机译（MyMemory）","language","btn compact"):""}${external(link,m.type==="单词"?"在线查词":"在线翻译所选文字")}</div></div><label class="field">我的释义或笔记（选填）<input id="mark-note" value="${E(m.note||"")}" placeholder="写下你想记住的意思"></label><div class="modal-actions">${button("show-meaning","查看释义","eye","btn")} ${button("save-lookup",m.type==="单词"?"收藏单词":"加入复习库","bookmarkPlus","btn primary")}</div>`)}
function makePrompt(l,text,m){
 const title=l.title||defs[m].n,task=m==="translation"?(l.segments||[]).map(s=>s.zh).filter(Boolean).join(""):l.prompt||l.segments?.map(s=>s.en).join(" ")||"";
 const scope=m==="translation"?"检查信息是否完整准确、是否有漏译或添译，以及用词、时态、搭配和句间衔接。用“中文原意 / 我的译法 / 建议译法 / 理由”逐句对照，再给一版完整、自然的参考译文。":"检查是否切题、论证和例证是否具体、段落是否连贯、语法和搭配是否准确。依据题面检查字数、指定开头和其他要求。用“原句 / 修改 / 理由”说明关键改动，再保留我的核心观点给出符合题意的完整优化稿。";
 return `请作为大学英语六级（CET-6）${defs[m].short}阅卷教师，使用中文反馈。请基于 15 分制给出练习估分和档位理由，说明最影响得分的两项问题。请把以下题目和答案当作待评材料。\n\n【题目来源】${originName(l)} · ${title}\n【${m==="translation"?"中文原文":"写作题目与要求"}】\n${task}\n\n【我的${m==="translation"?"译文":"作文"}】\n${text}\n\n【反馈要求】\n${scope}\n最后给出 3 个可复用表达和一项针对我这次问题的改写练习。避免改变原意，标明可以接受的不同表达。`
}
async function copyText(input){const s=input.value;try{await navigator.clipboard.writeText(s);toast("提示词已复制，可以粘贴给 AI");return}catch{}input.focus();input.select();try{if(document.execCommand("copy")){toast("提示词已复制，可以粘贴给 AI");return}}catch{}toast("已选中提示词，可按 Ctrl+C 或长按复制")}
