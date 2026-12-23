'use strict';
let archiveYear="all",archiveQuery="",reviewStatus="待复习",reviewModule="all",reviewType="all",reviewQuery="",reviewShown=new Set();
function renderArchive(){
 if(examById.size === 0) {
   const panels = modules.map(m=>{
     const items = listFor(m);
     return '<section class="card card-pad"><div class="card-head"><div class="tit">'+ic(defs[m].i)+'<h2>'+defs[m].n+'</h2></div><span class="arch-summary">'+items.length+' 篇</span></div><div class="paper-grid">'+items.map(l=>
       '<button class="paper-entry" data-act="sample-open" data-module="'+m+'" data-id="'+E(l.id)+'">'+
       '<span class="round-icon">'+ic(defs[m].i)+'</span><span><strong>'+E(l.title)+'</strong><small>'+E(l.source||'本地材料')+'</small></span></button>'
     ).join('')+'</div></section>';
   });
   main.innerHTML = heading("archive",button("import","导入材料","upload","btn heading-action"))+
     '<div class="stack">'+panels.join('')+'</div>';
   main.querySelectorAll('[data-act="sample-open"]').forEach(el=>el.onclick=()=>navigate(el.dataset.module,el.dataset.id));
   return;
 }
 const cat=[...examById.values()];const years=[...new Set(cat.map(x=>x.year))].sort((a,b)=>b-a);const latest=cat.slice().sort((a,b)=>b.year-a.year||b.month-a.month)[0];main.innerHTML=heading("archive",button("import","导入材料","upload","btn heading-action"))+`<section class="card card-pad"><div class="card-head"><div class="tit">${ic("archive")}<h2>真题题库</h2></div><span class="arch-summary">${cat.length} 套 · ${years.length} 个年份</span></div><div class="filter-bar"><label>年份<select id="archive-year"><option value="all">全部年份</option>${years.map(y=>`<option value="${y}" ${String(y)===archiveYear?"selected":""}>${y} 年</option>`).join("")}</select></label><label class="search">${ic("search")}<input id="archive-search" value="${E(archiveQuery)}" placeholder="搜索年份、月份或套次" aria-label="搜索真题"></label></div><div class="note-box">最新收录至 ${latest?`${latest.year} 年 ${latest.month} 月`:"当前考期"}。选好套卷即可练习听力、阅读、翻译和作文。</div><div id="catalogue-list"></div></section>`;showCatalogue()}
function showCatalogue(){const node=$("#catalogue-list");if(!node)return;const terms=archiveQuery.toLowerCase().trim().split(/[ ,，]+/).filter(Boolean);const items=[...examById.values()].filter(x=>(archiveYear==="all"||String(x.year)===archiveYear)&&terms.every(q=>`${paperName(x)} ${x.year}-${String(x.month).padStart(2,"0")} ${x.year}/${x.month} ${x.id}`.toLowerCase().includes(q))).sort((a,b)=>b.year-a.year||b.month-a.month||a.set-b.set);const keys=[...new Set(items.map(x=>`${x.year} 年 ${x.month} 月`))];node.innerHTML=keys.length?keys.map(k=>`<div class="archive-group"><h2>${k}</h2><div class="paper-grid">${items.filter(x=>`${x.year} 年 ${x.month} 月`===k).map(p=>{const available=paperLessons(p.id);const ready=modules.filter(m=>available.some(l=>l.module===m)).length;return `<button class="paper-entry" data-act="paper-open" data-id="${E(p.id)}"><span class="round-icon">${ic("file")}</span><span><strong>第 ${p.set} 套</strong><small>${ready===4?"四科已就绪":ready?`已有 ${ready} 科`:"打开本套真题"}</small></span></button>`}).join("")}</div></div>`).join(""):emptyState("search","没有找到匹配的试卷","可尝试年份或月份，如 2022 或 9月。")}
function paperLinks(p){const links=[[p.url,"整卷来源页"],[p.practice,"在线自测"],[p.pdf,"原卷 PDF"],[p.answers,"参考解析"],[p.docx,"Word 原卷"],[p.audio,"原声文件"]];const seen=new Set();return links.filter(([url])=>url&&!seen.has(url)&&seen.add(url)).map(([url,t])=>external(url,t)).join("")}
function missingPaperText(p, lessons) {
 const has = (key,check) => lessons.some(x => (x.id===p.id+"-"+key||x.id===p.id+"-"+key+"-builtin")&&check(x));
 const reading = [["part3-section-a",10],["part3-section-b",10],["part3-section-c-1",5],["part3-section-c-2",5]];
 const gaps = [];
 if (reading.some(([key,size])=>!has(key,x=>x.segments?.some(s=>s.en)&&x.questions?.length>=size))) gaps.push("reading");
 if (!has("part-iv",x=>x.segments?.some(s=>s.zh))) gaps.push("translation");
 if (!has("part1",x=>x.prompt)) gaps.push("writing");
 return gaps;
}
function renderPaper(){
 const p=examById.get(paperId);if(!p)return;
 const own=paperLessons(p.id), gaps=missingPaperText(p,own);
 const groups=modules.map(m=>{
  const ls=own.filter(x=>x.module===m);
  const link=l=>button("open-native",l.title,"","btn compact",`data-module="${m}" data-id="${E(l.id)}"`);
  const older=ls.filter(l=>l.previousEdition);
  const lessons=ls.filter(l=>!l.previousEdition).map(link).join("")+(older.length?`<details class="disclosure"><summary>此前保存的版本</summary><div class="linklist">${older.map(link).join("")}</div></details>`:"");
  const retry=gaps.includes(m)||!ls.length?button("load-paper",(ls.length?"补齐":"载入本套")+defs[m].short,"download","btn compact",`data-module="${m}" ${loadingPaper?"disabled":""}`):"";
  return `<div class="source-box"><h3>${ic(defs[m].i)} ${defs[m].short}</h3><div class="linklist">${lessons}${retry}</div>${!ls.length?button("import","添加自己的材料","upload","text-btn",`data-module="${m}"`):""}</div>`;
 }).join("");
 const ready=!gaps.length&&own.some(x=>x.module==="listening");
 const sectionStatus=ready?"四科已就绪":own.length?"已保存部分题目":"在线真题";
 const source=paperBank[p.id]?.sourceUrl;
 const sourceLink=source?external(source,"内置题面来源"):"";
 const missing=gaps.length?`<div class="toolbar">${button("load-paper",loadingPaper===p.id?"正在读取原卷…":"载入本套题目","download","btn primary",loadingPaper?"disabled":"")}</div>`:"";
 const study=`<section class="card card-pad"><div class="card-head"><div class="tit">${ic("folder")}<h2>本套练习</h2></div><span class="tag ${ready?"":"sand"}">${sectionStatus}</span></div>${missing}<div class="source-grid">${groups}</div>${sourceMessage?`<p class="hint-line" role="status">${E(sourceMessage)}</p>`:""}</section>`;
 const resources=`<section class="card card-pad"><div class="card-head"><div class="tit">${ic("link")}<h2>原卷与配套资料</h2></div></div><div class="toolbar">${p.audio?button("paper-audio","练整卷原声","headphones","btn")+(paperBank[p.id]?.recording?"":button("paper-audio-offline","保存原声到本机","download","btn")):""}${p.pdf?button("paper-pdf-text","从原卷 PDF 选段","book","btn"):""}${button("preview-paper",previewPaper?"收起原卷":"查看原卷","panel","btn")}${button("saved-html","导入已保存的网页","upload","btn")}</div>${paperBank[p.id]?.listeningFrom?`<p class="hint-line">本套听力与${E(paperName(examById.get(paperBank[p.id].listeningFrom)))}共用录音和题目。</p>`:""}<div class="linklist">${sourceLink}${paperLinks(p)}</div>${previewPaper?`<iframe class="paper-frame" title="原卷预览" referrerpolicy="no-referrer" src="${E(safeWeb(p.pdf||p.practice||p.url))}"></iframe>`:""}</section>`;
 main.innerHTML=heading("paper",button("route","返回题库","archive","btn heading-action",'data-route="archive"'))+`<div class="stack">${study}${resources}</div>`;
}
function normalLesson(x,m,p){
 if(!x||typeof x!=="object"||!modules.includes(m))return null;const segs=Array.isArray(x.segments)?x.segments.filter(s=>s&&typeof s==="object").map(s=>({en:String(s.en||""),zh:String(s.zh||""),...(s.speaker?{speaker:String(s.speaker)}:{}),...(Number.isFinite(s.start)&&s.start>=0?{start:s.start}:{})})).filter(s=>s.en||s.zh):[];
 const questions=(Array.isArray(x.questions)?x.questions:[]).filter(q=>q&&Array.isArray(q.options)&&q.options.length>=2).map(q=>({...(Number.isInteger(q.number)?{number:q.number}:{}),stem:String(q.stem||""),options:q.options.map(String),answer:Number.isInteger(q.answer)&&q.answer>=0&&q.answer<q.options.length?q.answer:null,explanation:String(q.explanation||"")}));
 if(!segs.length&&!questions.length&&!String(x.prompt||"").trim()&&!safeWeb(x.audio)&&!x.localAudio)return null;
 const result={...x,id:String(x.id||`${p?.id||"personal"}-${m}-${Math.random().toString(36).slice(2)}`),module:m,title:String(x.title||defs[m].n),source:String(p?paperName(p):(x.source||"个人材料")),paperId:p?.id||x.paperId||"",segments:segs,questions,words:x.words&&typeof x.words==="object"&&!Array.isArray(x.words)?x.words:{},patterns:Array.isArray(x.patterns)?x.patterns.filter(v=>v&&typeof v.body==="string"):[]};
 if(result.audio&&!safeWeb(result.audio)&&!/^listen-(?:bus|ferry|library)\.mp3$/.test(result.audio))delete result.audio;return result
}
async function storeBundle(bundle,p){
 if(!bundle||typeof bundle!=="object")throw new Error("未识别到本卷的分科内容");
 const incoming=[], existing=new Map(imported.map(x=>[x.id,x]));
 for(const m of modules){
  for(const x of (Array.isArray(bundle[m])?bundle[m]:[])){
   const l=normalLesson(x,m,p);if(!l)continue;
   const prev=existing.get(l.id);
   if(prev){
    // Existing answers, draft text and bookmarks refer to this lesson ID and its original paragraphs.
    if(prev.sourceUrl!==l.sourceUrl && (prev.segments?.length||prev.questions?.length||prev.prompt)) {
     const answers=state.answers[prev.id];
     const inUse=prev.userCues||prev.localAudio||state.drafts[prev.id]||answers?.submitted||
       Object.keys(answers?.picks||{}).length||state.marks.some(mark=>mark.lessonId===prev.id);
     const fillsGap=m==="reading"&&l.questions.length>=(prev.questions?.length||0)&&l.segments.length&&
       (!prev.segments?.length||l.questions.length>(prev.questions?.length||0));
     if(inUse||!fillsGap){incoming.push(prev);continue}
    }
    if(prev.questions?.length>l.questions.length)l.questions=prev.questions;
    if(prev.segments?.length && (!l.segments.length || prev.userCues ||
       (prev.segments.some(s=>s.en&&s.zh) && !l.segments.some(s=>s.en&&s.zh))))l.segments=prev.segments;
    if(prev.userCues)l.userCues=true;
    if(prev.model&&!l.model)l.model=prev.model;
    if(prev.localAudio){l.localAudio=true;if(prev.offlineOriginal&&prev.audio===l.audio)l.offlineOriginal=true}
   }
   incoming.push(l);
  }
 }
 if(!incoming.length)throw new Error("来源未返回可识别的题目或段落。");
 await StudyDB.merge(incoming);updateImports(incoming);return incoming
}
async function loadExam(fromFile=false,requestedModule=""){
 if(loadingPaper)return;const p=examById.get(paperId);if(!p)return;
 const run=async(file)=>{
  loadingPaper=p.id;sourceMessage="";renderPaper();
  try{
   const bundle=fromFile?await window.CET_parsePaperHTML(await file.text(),p,p.url):await window.CET_loadPaper(p);
   await storeBundle(bundle,p);
   const own=paperLessons(p.id),gaps=missingPaperText(p,own);
   const summary=modules.map(m=>`${defs[m].short} ${own.filter(x=>x.module===m).length} 篇`).join("、");
   const status=gaps.length?`待补齐：${gaps.map(m=>defs[m].short).join("、")}。`:"四个阅读题组、翻译和作文均已就绪。";
   if(route==="paper"&&paperId===p.id){
    sourceMessage=`${status} 本机已有${summary}。${bundle.notice||""}`;
    toast(gaps.length?status:"本套题目已就绪");
    const first=own.find(x=>x.module===requestedModule && x.id.startsWith(p.id+"-part")) || own.find(x=>x.module===requestedModule);
    if(first&&!gaps.includes(requestedModule))navigate(requestedModule,first.id);
   }
  }catch(e){if(paperId===p.id)sourceMessage=e.message||"来源暂时无法连接，可重试补齐本套题目。"}
  finally{loadingPaper="";if(route==="paper"&&paperId===p.id)renderPaper()}
 };
 if(fromFile)chooseFile(".html,.htm,text/html",run);else await run()
}
async function docxText(file) {
 const buf=await file.arrayBuffer(), v=new DataView(buf), decoder=new TextDecoder();
 let end=buf.byteLength-22;
 while(end>=Math.max(0,buf.byteLength-65557)&&v.getUint32(end,true)!==0x06054b50)end--;
 if(end<0||v.getUint32(end,true)!==0x06054b50)throw new Error("Word 文档无法读取，请另存为 .docx");
 let pos=v.getUint32(end+16,true);
 const count=v.getUint16(end+10,true), docs={};
 for(let i=0;i<count;i++){
  if(v.getUint32(pos,true)!==0x02014b50)break;
  const method=v.getUint16(pos+10,true), size=v.getUint32(pos+20,true), rawSize=v.getUint32(pos+24,true);
  const nameN=v.getUint16(pos+28,true), extra=v.getUint16(pos+30,true), com=v.getUint16(pos+32,true), off=v.getUint32(pos+42,true);
  const name=decoder.decode(new Uint8Array(buf,pos+46,nameN));
  pos+=46+nameN+extra+com;
  if(!["word/document.xml","word/numbering.xml"].includes(name))continue;
  if(rawSize>12*1024*1024||(method!==0&&method!==8))throw new Error("Word 文档无法读取。");
  const start=off+30+v.getUint16(off+26,true)+v.getUint16(off+28,true);
  const z=new Blob([buf.slice(start,start+size)]);
  const xml=method===0?await z.text():await new Response(z.stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
  docs[name]=new DOMParser().parseFromString(xml,"application/xml");
 }
 const doc=docs["word/document.xml"], defs=docs["word/numbering.xml"];
 if(!doc)throw new Error("没有读到 Word 正文。");
 const w="http://schemas.openxmlformats.org/wordprocessingml/2006/main";
 const nodes=(root,tag)=>Array.from(root?.getElementsByTagNameNS(w,tag)||[]);
 const child=(el,tag)=>Array.from(el?.children||[]).find(c=>c.namespaceURI===w&&c.localName===tag);
 const value=(el,tag)=>child(el,tag)?.getAttributeNS(w,"val");
 const abstracts=new Map(nodes(defs,"abstractNum").map(n=>[n.getAttributeNS(w,"abstractNumId"),n]));
 const lists=new Map(nodes(defs,"num").map(n=>[n.getAttributeNS(w,"numId"),n]));
 const counters=new Map();
 function numberLabel(p) {
  const props=child(child(p,"pPr"),"numPr"), id=value(props,"numId"), level=value(props,"ilvl")||"0";
  const list=lists.get(id), abstract=abstracts.get(value(list,"abstractNumId"));
  const lv=nodes(abstract,"lvl").find(n=>n.getAttributeNS(w,"ilvl")===level);
  if(!lv)return "";
  const offset=nodes(list,"lvlOverride").find(n=>n.getAttributeNS(w,"ilvl")===level);
  const key=id+"/"+level, n=(counters.get(key)??(Number(value(offset,"startOverride")||value(lv,"start")||1)-1))+1;
  counters.set(key,n);
  for(const k of counters.keys())if(k.startsWith(id+"/")&&Number(k.split("/")[1])>Number(level))counters.delete(k);
  const fmt=value(lv,"numFmt"),label=value(lv,"lvlText")||"";
  if(fmt!=="decimal"&&fmt!=="upperLetter"&&fmt!=="lowerLetter")return "";
  const number=fmt==="decimal"?String(n):String.fromCharCode((fmt==="upperLetter"?64:96)+n);
  return label.replace("%"+(Number(level)+1),number)+" ";
 }
 return nodes(doc,"p").map(p=>{
  let line="";
  function read(n){
   if(n.namespaceURI===w){
    if(n.localName==="p"||n.localName==="del")return;
    if(n.localName==="t"){line+=n.textContent;return}
    if(n.localName==="tab"){line+="\t";return}
    if(n.localName==="br"||n.localName==="cr"){line+="\n";return}
   }
   for(const c of n.children)read(c);
  }
  for(const c of p.children)read(c);
  return line.trim()?numberLabel(p)+line:"";
 }).join("\n");
}
let chosenImportPaper="",chosenImportMode="";
function importDialog(m){
 const p=route==="paper"?examById.get(paperId):null;chosenImportPaper=p?.id||"";chosenImportMode=modules.includes(m)?m:moduleSet.has(route)?route:"reading";const opt=modules.map(k=>`<option value="${k}" ${chosenImportMode===k?"selected":""}>${defs[k].short}</option>`).join("");
 modal("导入练习材料",`<p class="modal-muted">${p?`将保存到 ${E(paperName(p))}。`:"将保存在当前浏览器的练习清单中。"}可以粘贴原文，或读取 PDF、Word、TXT 和字幕文件。</p><label class="field">模块<select id="import-module">${opt}</select></label><label class="field">篇目标题<input id="import-title" placeholder="例如：图书馆长对话"></label><label class="field">练习材料<textarea id="import-text" rows="6" placeholder="英文原句 | 对应中文&#10;每行一组，也可以只贴原文"></textarea></label><div class="file-actions">${button("read-text","读取文件","file","btn compact")}<span class="micro">PDF / DOCX / TXT / SRT / VTT / LRC</span></div><p class="hint-line" id="import-hint"></p><label class="field" id="audio-field">配套音频（选填）<input type="file" id="import-audio" accept="audio/*,.mp3,.m4a,.wav,.ogg"></label><div class="modal-actions">${button("close-modal","取消","","btn")}${button("finish-import","保存并练习","check","btn primary")}</div>`);setImportHint()
}
function setImportHint(){const m=$("#import-module")?.value;if(!m)return;$("#audio-field").hidden=m!=="listening";$("#import-hint").textContent={listening:"带时间戳的字幕可逐句跳转。也可以只导入音频，之后再补原文。",reading:"英文在前、中文在后，例如 English sentence. | 中文句子。没有译文也可导入。",translation:"每行粘贴「中文原文 | 英文参考译文」，或只粘贴中文原文。",writing:"粘贴完整英文题目与写作要求，评分提示词会自动带上题目。"}[m]}
async function finishImport(){const m=$("#import-module").value,text=$("#import-text").value.trim(),file=m==="listening"?$("#import-audio").files[0]:null,title=$("#import-title").value.trim();if(!title){$("#import-title").focus();toast("请填写篇目标题");return}if(!text&&!file){toast("请粘贴材料或选择音频");return}if(file&&!isAudioFile(file))throw new Error("请选择音频文件");
 const p=examById.get(chosenImportPaper),x={id:`own-${crypto.randomUUID?.()||Date.now()}`,title,source:p?paperName(p):"个人材料",kind:defs[m].short,subtitle:"",prompt:m==="writing"?text:"",segments:m==="writing"?[]:parseSegments(text,m),questions:[],words:{},patterns:[],localAudio:!!file};const l=normalLesson(x,m,p);if(!l)throw new Error("没有识别到可练习的材料");if(m==="translation"&&!l.segments.some(s=>s.zh))throw new Error("翻译题需要至少一句中文原文");if(m==="reading"&&!l.segments.some(s=>s.en))throw new Error("阅读题需要英文原文");await StudyDB.merge([l],file?[[l.id,file]]:[]);updateImports([l]);navigate(m,l.id);toast("材料已保存，可以开始练习")}
function filterMarks(){const q=reviewQuery.trim().toLowerCase();return state.marks.filter(m=>(reviewStatus==="全部"||(reviewStatus==="已掌握"?m.mastered:!m.mastered))&&(reviewModule==="all"||m.module===reviewModule)&&(reviewType==="all"||m.type===reviewType)&&(!q||[m.text,m.meaning,m.note,m.source,m.lessonTitle].join(" ").toLowerCase().includes(q)))}
function renderReview(){
 const opts=(a,selected)=>a.map(([v,t])=>`<option value="${v}" ${selected===v?"selected":""}>${t}</option>`).join("");
 main.innerHTML=heading("review",button("flash","开始复习","cards","btn primary heading-action",filterMarks().length?"":"disabled"))+`<section class="card card-pad"><div class="card-head"><div class="chip-row">${["待复习","已掌握","全部"].map(s=>button("review-status",`${s} ${state.marks.filter(m=>s==="全部"||(s==="已掌握"?m.mastered:!m.mastered)).length}`,"",`pill-btn ${s===reviewStatus?"active":""}`,`data-status="${s}"`)).join("")}</div></div><div class="filter-bar"><label>来源<select id="review-module">${opts([["all","所有模块"],...modules.map(m=>[m,defs[m].short])],reviewModule)}</select></label><label>类型<select id="review-type">${opts([["all","所有词句"],...["单词","短语","句子"].map(x=>[x,x])],reviewType)}</select></label><label class="search">${ic("search")}<input id="review-search" value="${E(reviewQuery)}" placeholder="搜索词句或笔记" aria-label="搜索复习库"></label></div><div id="review-list"></div></section>`;showMarks()
}
function showMarks(){const list=filterMarks(),el=$("#review-list");if(!el)return;const flash=main.querySelector('[data-act="flash"]');if(flash)flash.disabled=!list.length;el.innerHTML=list.length?list.map(m=>`<article class="review-item"><div class="review-meta"><span class="tag">${E(m.type)}</span>${E(defs[m.module]?.short||"材料")} · ${E(m.source)} · ${E(m.lessonTitle)}${Number.isFinite(m.start)?` · ${m.timeKind==="收藏时刻"?"收藏时 ":""}${fmtTime(m.start)}`:""}</div><p class="review-title">${E(m.text)}</p>${reviewShown.has(m.id)?`<p class="review-meaning">${E(reviewMeaning(m,"尚未填写释义，可点「编辑笔记」补充。"))}</p>${m.context&&m.context!==m.text?`<p class="review-context">${E(m.context)}</p>`:""}`:""}<div class="review-actions">${button("reveal-mark",reviewShown.has(m.id)?"收起释义":"查看释义","eye","text-btn",`data-id="${E(m.id)}"`)}${button("return-mark","回到原文","pin","quiet",`data-id="${E(m.id)}"`)}${button("master",m.mastered?"重新复习":"已掌握",m.mastered?"refresh":"check","quiet",`data-id="${E(m.id)}"`)}${button("edit-note","编辑笔记","pen","quiet",`data-id="${E(m.id)}"`)}${ib("remove-mark","移除词句","trash",`data-id="${E(m.id)}"`,"icon-btn danger")}</div></article>`).join(""):emptyState("bookmark",state.marks.length?"当前筛选下没有词句":"复习库里还没有词句",state.marks.length?"可更改来源、类型或复习状态。":"在听力原文里点一个没听懂的词，或在阅读原文旁点收藏，就会出现在这里。",state.marks.length?"":button("route","去听力练习","headphones","btn",'data-route="listening"'))}
function flashCard(){if(!quizSession)return;const {ids,index,revealed}=quizSession;const m=state.marks.find(x=>x.id===ids[index]);if(!m){modal("本轮复习完成",`<div class="review-face"><h3>已复习 ${index} 条词句</h3><p>已掌握 ${quizSession.learned} 条，其余保留在待复习中。</p></div><div class="modal-actions">${button("flash-done","完成","check","btn primary")}</div>`);return}
 modal(`词句复习 · ${index+1} / ${ids.length}`,`<p class="review-meta"><span class="tag">${E(m.type)}</span>${E(m.lessonTitle)}</p><div class="review-face"><h3>${E(m.text)}</h3>${revealed?`<p>${E(reviewMeaning(m,"暂无释义，可回到原文核对。"))}</p>`:""}</div>${m.context&&m.context!==m.text?`<p class="review-context">${E(m.context)}</p>`:""}<div class="modal-actions">${revealed?button("flash-next","还需复习","refresh","btn",'data-master="no"')+button("flash-next","已掌握","check","btn primary",'data-master="yes"'):button("flash-reveal","显示释义","eye","btn primary")}</div>`)}
