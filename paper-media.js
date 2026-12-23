'use strict';
async function paperMedia(p,kind){
 const url=safeWeb(p?.[kind]);if(!url)throw new Error("本卷未提供该文件");const local=location.hostname==="127.0.0.1"&&location.port==="18616",targets=local?[`/api/material?id=${encodeURIComponent(p.id)}&kind=${kind}`,url]:[url];
 for(const target of targets){let timeout;try{const controller=new AbortController();timeout=setTimeout(()=>controller.abort(),60000);
 const res=await fetch(target,{signal:controller.signal,credentials:"omit",referrerPolicy:"no-referrer"});if(!res.ok)continue;const data=await res.blob();if(data.size<20)continue;
 const head=new Uint8Array(await data.slice(0,140).arrayBuffer());const signature=String.fromCharCode(...head);if(/^(\s*<!DOCTYPE|\s*<html)/i.test(signature))continue;if(kind==="pdf"&&!signature.includes("%PDF"))continue;
 return new Blob([data],{type:kind==="pdf"?"application/pdf":"audio/mpeg"})
 }catch{}finally{clearTimeout(timeout)}}throw new Error(kind==="pdf"?"无法直接读取原卷。可下载原卷 PDF 后用「添加材料」读取文件。":"无法直接保存音频。可以从原声文件链接下载，再用「连接本机音频」保存。")
}
async function paperAudio(p,offline=false,btn=null){if(!p?.audio)return;
 if(btn){btn.disabled=true;if(offline)btn.textContent="正在保存原声…"}
 try{let l=imported.find(x=>x.paperId===p.id&&x.module==="listening"&&(x.id===`${p.id}-original-recording`||x.audio===p.audio&&!Number.isFinite(x.audioStart)&&x.questions?.length>=25));
 if(!l)l={id:`${p.id}-original-recording`,module:"listening",paperId:p.id,title:"整卷听力原声",subtitle:"Full listening paper",source:paperName(p),kind:"真题听力",audio:p.audio,segments:[],words:{},questions:[],patterns:[]};
 let media=[];if(offline&&!l.localAudio){const blob=await paperMedia(p,"audio");l={...l,localAudio:true,offlineOriginal:true};media=[[l.id,blob]]}await StudyDB.merge([l],media);updateImports([l]);navigate("listening",l.id);if(offline)toast("原声已保存，可以离线重听")
 }finally{if(btn){btn.disabled=false;if(offline)btn.textContent="保存原声到本机"}}
}
let viewedPdfPages=[];
function setPdfPage(){const v=$("#pdf-pages").value;$("#pdf-passage").value=v==="all"?viewedPdfPages.filter(Boolean).join("\n\n"):viewedPdfPages[Number(v)-1]||""}
async function selectPdf(p,el){
 if(!p?.pdf)return;el.disabled=true;const text=el.textContent;el.textContent="正在读取原卷…";
 try{const blob=await paperMedia(p,"pdf");const pages=await readPdfText(blob,true);if(route!=="paper"||p.id!==paperId)return;viewedPdfPages=pages;const anchor=Number(new URL(p.pdf).hash.match(/page=(\d+)/)?.[1]||0);const selected=anchor>0&&anchor<=pages.length?anchor:0;const t=selected?pages[selected-1]:pages.filter(Boolean).join("\n\n");
 modal("从本卷选段练习",`<p class="modal-muted">${E(paperName(p))}。在原卷正文中选中需要练习的段落，也可以直接编辑，再选择模块。</p><label class="field">卷面页码<select id="pdf-pages"><option value="all">全部页面</option>${pages.map((_,i)=>`<option value="${i+1}" ${selected===i+1?"selected":""}>第 ${i+1} 页</option>`).join("")}</select></label><textarea class="dialog-copy line-gap" id="pdf-passage" aria-label="原卷文字">${E(t)}</textarea><div class="modal-actions">${["listening","reading","translation","writing"].map(m=>button("use-pdf-selection",defs[m].short,defs[m].i,"btn compact",`data-module="${m}"`)).join("")}</div>`)
 }finally{el.disabled=false;el.textContent=text}
}
function usePdfSelection(module){const ta=$("#pdf-passage");if(!ta)return;const text=(ta.selectionStart!==ta.selectionEnd?ta.value.slice(ta.selectionStart,ta.selectionEnd):ta.value).trim();if(!text){toast("请选中或保留需要的题目文字");return}const p=examById.get(paperId);importDialog(module);$("#import-title").value=`${paperName(p)} · ${defs[module].short}`;$("#import-text").value=text}
