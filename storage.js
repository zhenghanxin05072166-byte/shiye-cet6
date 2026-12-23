'use strict';
const StudyDB=(()=>{
  let opening;
  function open(){if(opening)return opening;opening=new Promise((resolve,reject)=>{const q=indexedDB.open("shiye-demo-material-v1",1);q.onupgradeneeded=()=>{q.result.createObjectStore("lessons",{keyPath:"id"});q.result.createObjectStore("audio")};q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)});return opening}
  async function get(store,key){const db=await open();return new Promise((resolve,reject)=>{const q=db.transaction(store).objectStore(store);const r=key===undefined?q.getAll():q.get(key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
  async function merge(lessons,media=[]){const db=await open();return new Promise((resolve,reject)=>{const tx=db.transaction(["lessons","audio"],"readwrite");tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error??new Error("本机存储写入中断"));for(const x of lessons)tx.objectStore("lessons").put(x);for(const [id,f] of media)tx.objectStore("audio").put(f,id)})}
  function toData(blob){return new Promise((resolve,reject)=>{const r=new FileReader();r.onerror=()=>reject(r.error);r.onload=()=>resolve(r.result);r.readAsDataURL(blob)})}
  async function audioBackup(){const db=await open();const keys=await new Promise((resolve,reject)=>{const q=db.transaction("audio").objectStore("audio").getAllKeys();q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)});const out=[];for(const k of keys)out.push([k,await toData(await get("audio",k))]);return out}
  function decodeAudio(data){const m=/^data:(audio\/[-+.\w]+|video\/mp4|application\/(?:ogg|octet-stream))?;base64,([a-zA-Z0-9+/=\s]+)$/.exec(data);if(!m)throw new Error("备份中的音频格式无法识别");const binary=atob(m[2]);return new Blob([Uint8Array.from(binary,c=>c.charCodeAt(0))],{type:m[1]||"audio/mpeg"})}
  return {get,merge,audioBackup,decodeAudio}
})();
const storageKey="shiye-demo-state-v1";
function blankState(){return {version:1,selected:{},positions:{},answers:{},drafts:{},glosses:{},marks:[],visited:{},route:"listening",paperId:"",speed:1}}
let state=blankState(),storageProblem=false;
try{const raw=JSON.parse(localStorage.getItem(storageKey)||"null");if(raw?.version===1)state={...blankState(),...raw}}catch{storageProblem=true}
let lastStudyWrite=JSON.stringify(state);
function mergeRecordChanges(base,local,external){
 const result={...external};for(const key of new Set([...Object.keys(base||{}),...Object.keys(local||{})])){
   const before=base?.[key],after=local?.[key];if(JSON.stringify(before)===JSON.stringify(after))continue;
   if(after===undefined)delete result[key];else result[key]=after
 }return result
}
function persist(){try{
 const disk=localStorage.getItem(storageKey);
 if(disk&&disk!==lastStudyWrite){const previous=JSON.parse(lastStudyWrite),external=JSON.parse(disk);
   if(external?.version===1){for(const key of ["positions","answers","drafts","glosses","visited"])state[key]=mergeRecordChanges(previous[key],state[key],external[key]);
     const byKey=items=>Object.fromEntries((items||[]).map(m=>[m.key,m]));
     state.marks=Object.values(mergeRecordChanges(byKey(previous.marks),byKey(state.marks),byKey(external.marks))).sort((a,b)=>b.created-a.created)
   }
 }
 const out=JSON.stringify(state);localStorage.setItem(storageKey,out);lastStudyWrite=out
 }catch{if(!storageProblem&&typeof toast==="function")toast("浏览器暂时无法保存，请从「学习数据」导出备份。");storageProblem=true}if(storageProblem){const status=document.getElementById("local-status");if(status){status.className="storage-alert";status.textContent="本机存储受限，请导出备份"}}}
function downloadData(name,data,type){const blob=new Blob([data],{type});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
function isAudioFile(file){return !!file&&(/^(audio\/|video\/mp4)/.test(file.type)||/\.(mp3|wav|m4a|aac|ogg|opus|flac|webm)$/i.test(file.name))}
function wordCount(s){return (String(s||"").match(/[A-Za-z]+(?:['’\-][A-Za-z]+)*/g)||[]).length}
function secondsOf(s){const v=s.trim().replace(",",".").split(":");return v.reduce((n,x)=>n*60+Number(x),0)}
function splitPair(lines,lang){
  const parts=lines.flatMap(x=>x.split(/\s*(?:\|{1,2}|｜)\s*/)).map(x=>x.trim()).filter(Boolean);
  const english=[],chinese=[];
  for(let s of parts){s=s.replace(/<\/?[^>]+>/g,"").trim();if(!s)continue;
    const at=s.search(/[\u3400-\u9fff]/);if(at>1&&/[A-Za-z]{2}/.test(s.slice(0,at))&&!/[A-Za-z]{2}/.test(s.slice(at))){english.push(s.slice(0,at).trim());chinese.push(s.slice(at).trim())}
    else if(at>=0)chinese.push(s);else english.push(s)}
  const pair={en:english.join(" "),zh:chinese.join("")};if(!pair.en&&!pair.zh&&parts.length)pair[lang==="translation"?"zh":"en"]=parts.join(" ");return pair
}
function parseSegments(text,lang){
  const raw=String(text||"").replace(/\r/g,"").replace(/^\uFEFF/,"").trim();if(!raw)return [];
  const result=[];const add=(lines,start)=>{const s=splitPair(lines,lang);if(s.en||s.zh)result.push({...s,...(Number.isFinite(start)?{start}:{})})};
  if(/-->/m.test(raw)){
    for(const group of raw.split(/\n[ \t]*\n/)){const lines=group.split("\n");const n=lines.findIndex(x=>x.includes("-->"));if(n<0)continue;const t=lines[n].match(/(?:\d+:)?\d{1,2}:\d{2}(?:[.,]\d+)?/);if(t)add(lines.slice(n+1),secondsOf(t[0]))}
    if(result.length)return result;
  }
  if(/^\s*\[\d{1,3}:\d{2}/m.test(raw)){
    for(const line of raw.split("\n")){const times=[...line.matchAll(/\[(\d{1,3}:\d{2}(?:[.,]\d+)?)\]/g)];if(!times.length)continue;const words=line.slice(times.at(-1).index+times.at(-1)[0].length).trim();for(const t of times){const start=secondsOf(t[1]);const prev=result.find(x=>x.start===start);if(prev){const pair=splitPair([words],lang);if(pair.en)prev.en=[prev.en,pair.en].filter(Boolean).join(" ");if(pair.zh)prev.zh+=pair.zh}else add([words],start)}}return result.sort((a,b)=>a.start-b.start);
  }
  if(raw.includes("|")||raw.includes("｜")){for(const line of raw.split(/\n+/))add([line]);return result}
  const seg=(s,locale)=>{if(typeof Intl.Segmenter==="function")return Array.from(new Intl.Segmenter(locale,{granularity:"sentence"}).segment(s),x=>x.segment.trim()).filter(Boolean);return s.match(/[^.!?。！？]+(?:[.!?。！？]+[”’"']*|$)/g)||[s]};
  const lines=raw.split(/\n+/).map(x=>x.trim()).filter(Boolean);
  for(let i=0;i<lines.length;i++){const x=lines[i],next=lines[i+1];if(next&&/^[A-Za-z"'“‘(]/.test(x)&&/^[\u3400-\u9fff“《]/.test(next)){add([x,next]);i++;continue}for(const s of seg(x,/[\u3400-\u9fff]/.test(x)?"zh":"en"))add([s])}
  return result
}
