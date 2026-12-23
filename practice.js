'use strict';
let boundAudio="",boundUrl="",audioEpoch=0,activeCue=-1,lastStoredAt=-10,pendingSeek=null,audioError=false;
function position(){return Number.isFinite(aud.currentTime)?aud.currentTime:0}
function rememberAudio(){if(boundAudio&&aud.readyState>=1){state.positions[boundAudio]=position();persist()}aud.pause()}
function duration(l=current()){return Number.isFinite(aud.duration)&&aud.duration>0?aud.duration:Number(l?.duration)||0}
function installedRecording(l){
  if(!l?.paperId||l.audioScope==="clip")return "";
  const paper=paperBank[l.paperId];
  if(!paper?.recording||!(l.audio===examById.get(l.paperId)?.audio||paper.listening.some(group=>group.audio===l.audio)))return "";
  const file=paper.recording.file;
  return file&&/^audio\/cet6-\d{4}-\d{2}-[123]\.m4a$/.test(file)?new URL(file,document.baseURI).href:"";
}
async function syncAudio(force=false){
  const l=route==="listening"?current():null;if(!force&&(l?.id||"")===boundAudio){if(l)updatePlayer();return}
  const stamp=++audioEpoch;aud.pause();if(boundUrl){URL.revokeObjectURL(boundUrl);boundUrl=""}aud.removeAttribute("src");aud.load();boundAudio=l?.id||"";activeCue=-1;audioError=false;pendingSeek=null;lastStoredAt=-10;
  if(!l)return;
  let src=installedRecording(l)||l.audio;const stored=l.localAudio?l.id:imported.find(x=>x.offlineOriginal&&x.localAudio&&x.audio&&x.audio===l.audio)?.id;if(stored){try{const blob=await StudyDB.get("audio",stored);if(stamp!==audioEpoch)return;if(blob){boundUrl=URL.createObjectURL(blob);src=boundUrl}}catch{}}
  if(stamp!==audioEpoch||boundAudio!==l.id)return;
  if(src&&(src===installedRecording(l)||/^(?:https?:\/\/|blob:|data:audio\/|listen-(?:bus|ferry|library)\.mp3$)/i.test(src))){pendingSeek=Object.hasOwn(state.positions,l.id)?Number(state.positions[l.id])||0:Number(l.audioStart)||0;aud.src=src;aud.playbackRate=Number(state.speed)||1;aud.load()}
  updatePlayer()
}
function setTime(t){if(route!=="listening"||!boundAudio)return;const max=duration()||Infinity;const target=Math.min(Math.max(Number(t)||0,0),max);if(aud.readyState>=1){try{aud.currentTime=target}catch{pendingSeek=target}}else pendingSeek=target;state.positions[boundAudio]=target;persist();updatePlayer()}
async function togglePlay(){if(route!=="listening"||!current())return;if(!aud.paused){aud.pause();return}if(!aud.getAttribute("src")){toast("本篇还没有音频，可以添加 MP3 或其他音频文件");return}try{if(audioError){pendingSeek=state.positions[boundAudio]||0;aud.load()}if(aud.ended)setTime(0);await aud.play()}catch{toast("音频暂时无法播放，可在播放器下方连接本机音频");audioError=true;updatePlayer()}}
function cueOf(l,t){let at=-1,best=-1;for(const [i,s] of (l?.segments||[]).entries())if(Number.isFinite(s.start)&&s.start<=t+.04&&s.start>=best){best=s.start;at=i}return at}
function drawWave(){
 const cv=$("#wave");if(!cv)return;const rect=cv.getBoundingClientRect(),w=rect.width,h=rect.height;if(!w||!h)return;
 const dpr=Math.min(window.devicePixelRatio||1,2),want=Math.round(w*dpr);if(cv.width!==want||cv.height!==Math.round(h*dpr)){cv.width=want;cv.height=Math.round(h*dpr)}
 const ctx=cv.getContext("2d");ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
 const l=current(),values=window.CET_WAVES?.[l?.id];const progress=duration(l)?Math.min(1,position()/duration(l)):0;
 if(!values?.length){ctx.fillStyle="#d7e1d5";ctx.fillRect(0,h/2-2,w,4);ctx.fillStyle="#347352";ctx.fillRect(0,h/2-2,w*progress,4);return}
 const count=Math.max(12,Math.min(values.length,Math.floor(w/4.2))),stride=w/count,bw=Math.min(3,stride*.62);
 for(let i=0;i<count;i++){const v=Number(values[Math.floor(i*values.length/count)])||0;const hh=3+v*(h-4);ctx.fillStyle=i/count<=progress?"#458360":"#a3bda5";ctx.beginPath();if(ctx.roundRect)ctx.roundRect(i*stride,(h-hh)/2,bw,hh,bw/2);else ctx.rect(i*stride,(h-hh)/2,bw,hh);ctx.fill()}
}
function updatePlayer(){
 if(route!=="listening")return;const l=current();if(!l)return;const isPlaying=!aud.paused;const max=duration(l),now=position();
 for(const el of $$("[data-play]")){el.innerHTML=ic(isPlaying?"pause":"play")+(el.dataset.play==="text"?(isPlaying?"暂停":"播放"):"");el.setAttribute("aria-label",isPlaying?"暂停":"播放");el.title=isPlaying?"暂停":"播放"}
 $(".player")?.classList.toggle("playing",isPlaying);const range=$("#seek");if(range){range.max=max||1;range.value=now;range.setAttribute("aria-valuetext",`${fmtTime(now)} / ${fmtTime(max)}`)}
 for(const el of $$("[data-elapsed]"))el.textContent=fmtTime(now);for(const el of $$("[data-duration]"))el.textContent=max?fmtTime(max):"--:--";
 const notice=$("#audio-notice");if(notice)notice.hidden=!!aud.getAttribute("src")&&!audioError;
 drawWave();const at=cueOf(l,now);if(at!==activeCue){activeCue=at;if(drawerOpen)updateCue(true)}
}
function updateCue(follow=false){for(const row of drawer.querySelectorAll("[data-row]"))row.classList.toggle("active-seg",Number(row.dataset.row)===activeCue);if(follow&&followAudio&&activeCue>=0){const row=$(`#transcript [data-row="${activeCue}"]`),body=$(".drawer-body");if(row&&body){const r=row.getBoundingClientRect(),b=body.getBoundingClientRect();if(r.top<b.top+6||r.bottom>b.bottom-6)body.scrollTop+=r.top-b.top-18}}}
function albumArt(){return `<div class="album-art" aria-hidden="true"><div class="cassette"><div class="cass-label"><div class="cass-print">Study Tape<span>C-60</span></div><div class="cass-window"><i class="reel"></i><i class="tape-recess"></i><i class="reel"></i></div></div><div class="cass-bottom"></div><i class="screw s1"></i><i class="screw s2"></i><i class="screw s3"></i><i class="screw s4"></i></div></div>`}
function player(l){
 const speed=[.75,1,1.25,1.5,1.75,2].map(s=>`<option value="${s}" ${state.speed===s?"selected":""}>${s}×</option>`).join("");
 return `<section class="card player"><div class="album"><div class="album-info"><div class="album-tag">${ic("headphones")} ${E(l.kind||"听力")} <i class="rule"></i> ${E(originName(l))}${l.source==="原创专项"?" · 合成朗读":""}</div><h2>${E(l.title)}</h2><p class="album-sub" lang="en">${E(l.subtitle||"Listening practice")}</p></div>${albumArt()}</div><div class="player-body">${Number.isFinite(l.audioStart)?button("section-start",`回到本段起点 ${fmtTime(l.audioStart)}`,"clock","text-btn"):""}<div class="wave-box"><canvas id="wave" aria-hidden="true"></canvas><input type="range" id="seek" min="0" max="${Number(l.duration)||1}" step=".05" value="0" aria-label="播放进度"></div><div class="times"><span data-elapsed>00:00</span><span data-duration>${fmtTime(l.duration)}</span></div><div class="player-controls">${ib("play","播放","play",'data-play="icon"',"play-big")}${ib("back","后退 5 秒","back5")}${ib("forward","前进 5 秒","forward5")}<select class="speed" id="speed" aria-label="播放速度">${speed}</select>${button("transcript","听力原文","panel","btn transcript-open",'aria-controls="transcript"')}</div><div id="audio-notice" hidden class="hint-line">可连接本地音频，或检查在线音频能否打开。 ${button("attach-audio","连接音频","clip","text-btn")}</div></div></section>`
}
function rail(l){
 const all=listFor(route);let siblings=l.paperId?all.filter(x=>x.paperId===l.paperId):all.filter(x=>!x.paperId);if(!siblings.length)siblings=all;
 const fmt=x=>`${E(x.kind||defs[route].short)}${route==="listening"&&x.duration?` · ${fmtTime(x.duration)}`:""}`;
 const marks=marksFor(l);
 return `<aside class="stack rail"><section class="card list-card"><div class="card-head"><h2>练习清单</h2><span class="pill">${siblings.length} 篇</span></div>${siblings.map(x=>`<button class="lesson-row${x.id===l.id?" is-current":""}" data-act="pick-lesson" data-id="${E(x.id)}"><span class="round-icon">${ic(x.id===l.id&&route==="listening"?"wave":defs[route].i)}</span><span><strong>${E(x.title)}</strong><small>${fmt(x)}</small></span></button>`).join("")}<button class="rail-more" data-act="lesson-picker">${ic("list")} 更换练习材料</button></section><section class="card saved-card"><div class="card-head"><h2>本篇收藏</h2><span class="pill" id="rail-count">${marks.length} 条</span></div><div id="rail-items">${marks.length?marks.slice(0,4).map(m=>`<button class="saved-mini" data-act="view-mark" data-id="${E(m.id)}">${ic("bookmark")} ${E(m.text)}</button>`).join(""):`<div class="saved-placeholder">${ic("bookmarkPlus")}<p>${route==="listening"?"在原文中点选单词或收藏整句，稍后可以集中复习。":route==="writing"?"可以在编辑区收藏选中的表达，留待下次写作时参考。":"在材料中点词或划选短语，也可以一键收藏整句。"}</p></div>`}</div>${marks.length?`<button class="rail-more" data-act="route" data-route="review">${ic("cards")} 打开复习库</button>`:""}</section></aside>`
}
function answersOf(l){return state.answers[l.id]||(state.answers[l.id]={picks:{},submitted:false})}
function quiz(l){const qs=l.questions||[];if(!qs.length)return "";const ans=answersOf(l),picks=ans.picks||{},known=qs.filter(q=>Number.isInteger(q.answer)&&q.answer>=0).length;const total=qs.filter((_,i)=>picks[i]!==undefined).length,correct=qs.filter((q,i)=>Number.isInteger(q.answer)&&q.answer>=0&&picks[i]===q.answer).length;
 return `<section class="card card-pad" id="quiz"><div class="card-head quiz-top"><div class="tit">${ic("list")}<h2>${defs[route].short}题目</h2></div><span class="pill">${total} / ${qs.length} 已答</span></div>${qs.map((q,i)=>`<div class="quiz-question"><p class="question-stem" lang="en"><span class="q-num">${String(q.number??i+1).padStart(2,"0")}</span>${E(q.stem||`Question ${q.number??i+1}`)}</p><div class="options">${(q.options||[]).map((o,j)=>`<button class="option${picks[i]===j?" selected":""}${ans.submitted&&q.answer===j?" correct":""}${ans.submitted&&Number.isInteger(q.answer)&&q.answer>=0&&picks[i]===j&&q.answer!==j?" wrong":""}" data-act="answer" data-q="${i}" data-opt="${j}" aria-pressed="${picks[i]===j}"><span class="letter">${String.fromCharCode(65+j)}</span><span>${E(o)}</span></button>`).join("")}</div>${ans.submitted?`<div class="explain">${Number.isInteger(q.answer)&&q.answer>=0?`参考答案 ${String.fromCharCode(65+q.answer)}。`:"来源未提供本题答案。"} ${E(q.explanation||"")}</div>`:""}</div>`).join("")}<div class="quiz-footer"><span>${ans.submitted?`已核对 ${known} 题，答对 ${correct} 题`:"选好答案后，可查看本篇解析。"}</span>${button(ans.submitted?"retry-quiz":"grade",ans.submitted?"重新作答":"核对答案",ans.submitted?"refresh":"check","btn compact")}</div></section>`
}
function renderQuiz(l){const old=$("#quiz");if(old)old.outerHTML=quiz(l)}
function segRow(l,i,mode){
 const s=l.segments[i];const lang=mode==="translation"?"zh":"en";const text=s[lang]||"",provided=s[lang==="zh"?"en":"zh"]||"",trans=provided||cachedTranslation(text,lang);const reveal=mode==="listening"?showTranscriptZh:(allZh!==rowZh.has(i));const marked=marksFor(l).some(m=>m.index===i&&m.type==="句子"&&m.text===text);
 const timed=Number.isFinite(s.start),tools=mode==="listening"?`<div class="seg-meta">${timed?`<button class="stamp" data-act="jump" data-idx="${i}" title="定位到该句">${fmtTime(s.start)}</button>`:`<span>第 ${i+1} 句</span>${button("set-cue","设为当前时间","","text-btn",`data-idx="${i}"`)}`}${s.speaker?`<span>${E(s.speaker)}</span>`:""}</div>`:"";
 return `<div class="segment" data-row="${i}">${tools}<div ${sourceAttributes(l,i,lang)} class="${lang==="en"?"segtext":"segzh"}" lang="${lang==="en"?"en":"zh-CN"}">${lang==="en"?tokenise(text,l,mode==="listening"):E(text)}</div>${reveal?(trans?`<div ${sourceAttributes(l,i,lang==="en"?"zh":"en")} class="translation-line">${provided?"":'<span class="tag neutral">在线机译</span> '}${lang==="zh"?tokenise(trans,l):E(trans)}</div>`:`<div class="translation-line">${button("translate-row","在线机译本句（MyMemory）","language","text-btn",`data-idx="${i}"`)} ${external(`https://translate.google.com/?sl=${lang==="en"?"en":"zh-CN"}&tl=${lang==="en"?"zh-CN":"en"}&text=${encodeURIComponent(text)}&op=translate`,"在线查看此句翻译")}</div>`):""}<div class="segtools">${mode!=="listening"?button("row-zh",reveal?"收起对照":lang==="zh"?"参考译文":"看翻译","eye","text-btn",`data-idx="${i}"`):""}${mode==="listening"?button("mark-row",marked?"已收藏整句":"收藏整句",marked?"bookmark":"bookmarkPlus",marked?"text-btn sentence-mark marked":"text-btn sentence-mark",`data-idx="${i}"`):ib("mark-row",marked?"已收藏本句":"收藏本句",marked?"bookmark":"bookmarkPlus",`data-idx="${i}"`,marked?"icon-btn marked":"icon-btn")}</div></div>`
}
function savedTranscriptWord(m){
 if(!m)return null;
 return state.marks.find(item=>item.lessonId===m.lessonId&&item.index===m.index&&item.type==="单词"&&item.text.toLowerCase()===m.text.toLowerCase());
}
function transcriptWordBar(){
 const m=transcriptWord;
 if(!m)return `<span class="wordbar-hint">${ic("bookmarkPlus")}点原文中的英文单词，可单独收藏。</span>`;
 const saved=savedTranscriptWord(m);
 return button("save-transcript-word",`${saved?"已收藏单词":"收藏单词"} ${m.text}`,saved?"check":"bookmarkPlus",saved?"btn compact word-saved":"btn primary compact",saved?"disabled":"")
   +button("define-transcript-word","查看释义","eye","text-btn");
}
function updateTranscriptWord(){
 const bar=drawer.querySelector(".transcript-wordbar");
 if(bar)bar.innerHTML=transcriptWordBar();
 for(const token of drawer.querySelectorAll(".word.is-picked"))token.classList.remove("is-picked");
 if(!transcriptWord)return;
 const row=drawer.querySelector(`[data-row="${transcriptWord.index}"]`);
 for(const token of row?.querySelectorAll("[data-word]")||[]){
   if(token.dataset.word.toLowerCase()===transcriptWord.text.toLowerCase())token.classList.add("is-picked");
 }
}
function pickTranscriptWord(token){
 const row=token.closest("[data-context]");
 const l=current();
 if(!drawerOpen||route!=="listening"||!row||!drawer.contains(row)||row.dataset.lang!=="en"||row.dataset.lesson!==l?.id)return;
 const index=Number(row.dataset.context),word=token.dataset.word;
 hideSelection();
 if(transcriptWord?.index===index&&transcriptWord.text===word&&transcriptWord.lessonId===l.id)return;
 if(!aud.paused)aud.pause();
 transcriptWord=makeLookup(l,index,word,"en","单词");
 updateTranscriptWord();
}
function renderDrawer(){
 if(!drawerOpen||route!=="listening"){drawer.hidden=true;return}const l=current();drawer.hidden=false;
 drawer.innerHTML=`<div class="drawer-head"><div><h2>听力原文</h2>${ib("close-transcript","收起原文","close")}</div><p>${E(l.title)} · ${l.segments.length} 句</p><div class="toolbar">${button("drawer-zh",showTranscriptZh?"隐藏中文":"显示中文","language","pill-btn"+(showTranscriptZh?" active":""))}<label class="check-line"><input id="follow-audio" type="checkbox" ${followAudio?"checked":""}>跟随播放</label>${button("subtitles","导入字幕","upload","text-btn")}</div></div><div class="drawer-body">${l.segments.length?l.segments.map((_,i)=>segRow(l,i,"listening")).join(""):emptyState("panel","还没有配套原文","可以导入 SRT、VTT、LRC 或双语文本，添加原文和译文。",button("subtitles","导入原文","upload"))}</div>${l.segments.length?'<div class="transcript-wordbar" aria-live="polite" aria-atomic="true"></div>':""}<div class="drawer-foot"><div class="toolbar">${button("play","播放","play","btn primary compact",'data-play="text"')}${ib("back","后退 5 秒","back5")}<span class="times" data-elapsed>${fmtTime(position())}</span></div>${button("attach-audio","连接本机音频","clip","text-btn")}</div>`;
 updateTranscriptWord();updatePlayer();updateCue(true)
}
function fallbackPatterns(m){return m==="writing"?[{label:"提出观点",body:"A common view is that … . In my experience, however, … ."}, {label:"用事例支撑观点",body:"One example comes from … . When …, we found that … ."}, {label:"回扣题目",body:"The lesson is that … . A practical first step would be to … ."}]:[{label:"表达时间变化",body:"Over the past …, … has grown from … to … ."}, {label:"说明意义",body:"This approach enables … to …, while also helping … ."}, {label:"处理长句",body:"先写主语和谓语，再处理时间、地点与补充说明。必要时把中文长句拆成两个英文句子。"}]}
function references(l,m){const pats=l.patterns?.length?l.patterns:fallbackPatterns(m);return `<section class="card card-pad"><div class="card-head"><div class="tit">${ic("book")}<h2>${m==="writing"?"写作参考":"翻译参考"}</h2></div></div><details class="disclosure"><summary>${m==="writing"?"展开写作模板":"展开翻译句式模板"}</summary>${pats.map(p=>`<div class="pattern"><strong>${E(p.label)}</strong><p>${E(p.body)}</p></div>`).join("")}</details>${m==="writing"?`<details class="disclosure"><summary>查看参考范文</summary>${l.model?`<p class="model" lang="en">${E(l.model)}</p>`:`<p class="subtext">该题暂无配套范文，可参考下方原创范例。</p><p class="model">${E(original.writing?.[0]?.model||"")}</p>`}</details>`:`<details class="disclosure"><summary>查看完整参考译文</summary><p class="model" lang="en">${E((l.segments||[]).map(s=>s.en).filter(Boolean).join(" ")||l.model||"本题暂无配套参考译文。")}</p></details>`}</section>`}
function editor(l,m){const draft=state.drafts[l.id]||"";return `<section class="card card-pad"><div class="card-head"><div class="tit">${ic("pen")}<h2>我的${m==="writing"?"作文":"译文"}</h2></div><span class="word-count" id="word-count">${wordCount(draft)} words</span></div><textarea id="draft" class="writer" lang="en" spellcheck="true" aria-label="我的${m==="writing"?"作文":"译文"}" placeholder="在这里开始写作，内容会自动保存在此浏览器……">${E(draft)}</textarea><div class="editor-foot">${button("draft-mark","收藏选中文字","bookmarkPlus","text-btn")}${button("prompt","生成 AI 评分提示词","spark","btn primary")}</div></section>`}
function renderPractice(){const l=current();if(!l){main.innerHTML=heading(route)+emptyState(defs[route].i,"暂无材料","从练习材料中选择一篇即可开始。",button("route","打开真题题库","archive","btn",'data-route="archive"'));return}
 const isL=route==="listening",isR=route==="reading",isT=route==="translation";const band=`<div class="lesson-band"><span class="tag">${E(originName(l))} · ${E(l.kind||defs[route].short)}</span><h2>${E(l.title)}</h2><p>${E(l.subtitle||"")}</p></div>`;
 const reading=(isR||isT)?`<section class="card card-pad" id="passage"><div class="card-head"><div class="tit">${ic(isR?"book":"language")}<h2>${isR?"阅读原文":"中文原文"}</h2></div>${button("all-zh",allZh?"收起全部对照":isR?"显示全部译文":"对照参考译文","eye","btn compact")}</div><div class="seglist">${l.segments.map((_,i)=>segRow(l,i,route)).join("")}</div></section>`:"";
 const writing=route==="writing"?`<section class="card card-pad"><div class="card-head"><div class="tit">${ic("file")}<h2>写作要求</h2></div></div><p class="english-prose prose-prompt" lang="en">${E(l.prompt||"")}</p></section>`:"";
 main.innerHTML=heading(route,button("route","练习材料","archive","btn heading-action",'data-route="archive"'))+`<div class="workspace"><div class="stack main-side">${isL?player(l):band}${reading}${writing}${isL||isR?quiz(l):editor(l,route)+references(l,route)}${l.paperId?`<div>${button("paper-open","返回本套真题","folder","text-btn",`data-id="${E(l.paperId)}"`)}</div>`:""}</div>${rail(l)}</div>`
}
function refreshMarks(){menu();if(!moduleSet.has(route))return;const l=current();const holder=main.querySelector(".rail");if(holder)holder.outerHTML=rail(l);if(route==="reading"||route==="translation"){const listing=main.querySelector(".seglist");if(listing)listing.innerHTML=l.segments.map((_,i)=>segRow(l,i,route)).join("")}if(drawerOpen){const old=$(".drawer-body")?.scrollTop||0;renderDrawer();if($(".drawer-body"))$(".drawer-body").scrollTop=old}}
function lessonPicker(){const list=listFor(route);modal("选择练习材料",`<div class="help-list">${list.map(l=>`<button class="paper-entry" data-act="pick-lesson" data-id="${E(l.id)}"><span class="round-icon">${ic(defs[route].i)}</span><span><strong>${E(l.title)}</strong><small>${E(originName(l))} · ${E(l.kind||defs[route].short)}</small></span></button>`).join("")}</div><div class="modal-actions">${button("import","导入自己的材料","upload","btn")} ${button("route","浏览练习材料","archive","btn primary",'data-route="archive"')}</div>`)}
