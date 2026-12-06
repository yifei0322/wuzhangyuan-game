import type { BranchingSession } from '../narrative/branching-session';
import { dialogueNotices, clarificationText, evaluateDialogue, polishDialogue, referenceMatch, relevantClue, validReferences, type DialogueTurn } from '../narrative/branching-dialogue';
import { expressionHeadingHTML, expressionPaperHTML } from './expression-view';
import { handleCluePopup } from './dialogue-clues';
import { esc, btn } from './view-common';
import { aiEnabled, readRuntimeMode } from '../runtime-mode';

type Draft = {node:string; position:number; text:string; selected:string[]; feedback:string; previous:string|null; turns:DialogueTurn[]};
export function createBranchingExpression(root:HTMLElement,options:{key:string; session:()=>BranchingSession; blocked:()=>boolean; render:()=>void; commit:(action:string)=>boolean}){
 const key=options.key+':expression';let draft:Draft,request:AbortController|null=null,task:'speak'|'polish'='speak',notice='',fixedMode=false;
 function sync(){const s=options.session();if(draft?.node===s.node.id&&draft.position===s.actionCount)return;
  draft={node:s.node.id,position:s.actionCount,text:'',selected:[],feedback:'',previous:null,turns:[]};notice='';fixedMode=false;
  try{const saved=JSON.parse(localStorage.getItem(key)||'null');if(saved?.node===draft.node&&saved.position===draft.position&&typeof saved.text==='string'&&saved.text.length<=1500&&Array.isArray(saved.selected)&&saved.selected.every((id:unknown)=>typeof id==='string'&&s.clues.includes(id))){draft={...draft,text:saved.text,selected:[...new Set<string>(saved.selected)],feedback:typeof saved.feedback==='string'?saved.feedback:'',previous:typeof saved.previous==='string'?saved.previous:null,turns:Array.isArray(saved.turns)?saved.turns.filter((t:DialogueTurn)=>typeof t?.text==='string'&&typeof t?.reason==='string').slice(-3):[]};}}catch{/* Plot save is independent of a malformed draft. */}
  if(draft.feedback==='人选已经说清。准备请他查什么、做什么？补这一项即可。'||draft.feedback.includes('看看怎么说'))draft.feedback=clarificationText(s,{kind:'clarify',reason:'unclear'});
 }
 function persist(){try{localStorage.setItem(key,JSON.stringify(draft));}catch{notice='草稿未能保存，离开前请复制原话。';}}
 function cancel(){if(request){request.abort();request=null;notice='已停止等待，原话与引用已保留。';}}
 function view(hud:string,background:string){sync();const s=options.session(),n=s.node,busy=!!request,offline=!aiEnabled(readRuntimeMode());
  const clues=s.clues.map(id=>({id,title:s.story.clueTitles?.[id]??s.story.clues[id],text:s.story.clues[id]}));
  const readiness=s.readiness;
  const review=readiness.length?`<details><summary>查看部署准备</summary><p>准备不足仍可出发，但会承担相应后果。线索引用不代替实际查证。</p>${readiness.map(r=>`<p>${esc(r.text)}<br>${r.gaps.length||r.missingFacts.length?esc([...r.gaps,...r.missingFacts.map(f=>'尚未核实：'+f)].join('；')):'所需准备已齐备。'}</p>`).join('')}</details>`:'';
  const fixed=offline||fixedMode;
  if(fixed){
   const choices=(n.choices??[]).filter(c=>s.choiceAvailable(c)).map(c=>`<button data-expression-fixed="${esc(c.id)}" ${busy||options.blocked()?'disabled':''}>${esc(c.text)}<i aria-hidden="true">›</i></button>`).join('');
   return `<main class="workspace-screen expression-workspace narrative-expression" data-phase="expression"><div class="thought-landscape" style="background-image:url('${esc(background)}')"></div>${hud}<div class="workspace-layout"><section class="expression-center">${expressionHeadingHTML(n.dialogue?.listener||n.speaker,n.text)}<p role="status">选择一句固定说法继续。</p><div class="branch-options branch-preset-options">${choices}</div>${!offline?btn('expression-use-free','返回自由输入'):''}${review}</section></div></main>`;
  }
  const paper=expressionPaperHTML({evidence:'',clues,selected:draft.selected,draft:draft.text,busy,maxLength:1500,
   status:notice||(busy?(task==='polish'?'正在润色……':'正在等待回应……'):draft.feedback),guidance:false,
   polishActions:busy?btn('cancel-speech',task==='polish'?'取消润色':'停止等待'):btn('polish-expression','润色表达','polish-button',!draft.text.trim()&&!draft.selected.length)+(draft.previous!==null?btn('undo-polish','撤销润色'):''),
   confirmActions:btn('speak',notice?'重试':'确认说出','confirm-expression',busy||options.blocked()||!draft.text.trim())+(!busy&&notice?btn('expression-use-fixed','改用固定说法'):''),help:review,
  });
  return `<main class="workspace-screen expression-workspace narrative-expression" data-phase="expression"><div class="thought-landscape" style="background-image:url('${esc(background)}')"></div>${hud}<div class="workspace-layout"><section class="expression-center">${expressionHeadingHTML(n.dialogue?.listener||n.speaker,n.text)}${paper}</section></div></main>`;
 }
 async function submit(polish=false){sync();if(request||options.blocked()||(!draft.text.trim()&&(!polish||!draft.selected.length)))return;
  const s=options.session(),before=JSON.stringify(s.snapshot()),words=draft.text,selected=[...draft.selected];
  if(!polish&&!validReferences(s,selected)){draft.feedback=dialogueNotices.evidence;notice='';persist();options.render();return;}
  const offline=!aiEnabled(readRuntimeMode()),reference=referenceMatch(s,words);
  if(offline&&polish){notice='当前未连接 AI，原话已保留。可在菜单中配置 AI 后再润色。';options.render();return;}
  if(offline&&!reference){draft.feedback='当前未连接 AI，无法可靠理解自由措辞。原话已保留；请在菜单中配置 AI，或选择固定说法继续。';notice='';persist();options.render();return;}
  const controller=new AbortController();request=controller;task=polish?'polish':'speak';notice='';options.render();
  const current=()=>request===controller&&!controller.signal.aborted&&!options.blocked()&&JSON.stringify(options.session().snapshot())===before&&localStorage.getItem(options.key)===before;
  try{
   if(polish){if(!validReferences(s,selected))throw Error(dialogueNotices.evidence);const polished=await polishDialogue(draft.previous===''?'':words,selected.map(id=>s.story.clues[id]),controller.signal,undefined,s);if(!current())return;draft.previous=words;draft.text=polished;draft.feedback='';persist();}
   else{
    const result=reference?{kind:'accept' as const,choice:reference.id}:await evaluateDialogue(s,words,selected,controller.signal,undefined,draft.turns);
    if(!current())return;
    if(result.kind==='clarify'){draft.feedback=clarificationText(s,result);draft.turns=[...draft.turns,{text:words,reason:draft.feedback}].slice(-3);persist();}
    else {request=null;options.commit('say:'+JSON.stringify({choice:result.choice,text:words,clues:selected,method:reference?'reference':'ai'}));}
   }
  }catch(e){if(current())notice=(e instanceof Error?e.message:'连接暂时失败')+' 原话与引用已保留，未推进剧情。';}
  finally{if(request===controller)request=null;options.render();}
 }
 function click(target:HTMLElement){sync();const el=target.closest<HTMLElement>('button')??target;
  if(handleCluePopup(root,el))return true;
  const action=el.dataset.action;
  if(action==='cancel-speech'){cancel();options.render();return true;}
  if(action==='expression-use-fixed'||action==='expression-use-free'){if(request||options.blocked())return true;fixedMode=action==='expression-use-fixed';options.render();return true;}
  if(el.dataset.expressionFixed){if(request||options.blocked()||(!fixedMode&&aiEnabled(readRuntimeMode())))return true;const s=options.session(),c=s.node.choices?.find(c=>c.id===el.dataset.expressionFixed&&s.choiceAvailable(c));if(c)options.commit('say:'+JSON.stringify({choice:c.id,text:c.text,clues:[],method:'reference'}));return true;}
  if(!['insert-clue','remove-clue','clear-expression','polish-expression','undo-polish','speak'].includes(action??''))return false;
  if(request||options.blocked())return true;
  if(action==='speak'){void submit();return true;}
  if(action==='polish-expression'){void submit(true);return true;}
  if(action==='insert-clue'&&el.dataset.clue&&options.session().clues.includes(el.dataset.clue)&&!draft.selected.includes(el.dataset.clue))draft.selected.push(el.dataset.clue);
  if(action==='remove-clue')draft.selected=draft.selected.filter(id=>id!==el.dataset.clue);
  if(action==='clear-expression'){draft.text='';draft.selected=[];draft.previous=null;}
  if(action==='undo-polish'&&draft.previous!==null){draft.text=draft.previous;draft.previous=null;}
  draft.feedback='';notice='';persist();options.render();return true;
 }
 root.addEventListener('input',e=>{const el=e.target as HTMLTextAreaElement;if(el.id!=='player-expression'||request||options.blocked())return;sync();draft.text=el.value.slice(0,1500);draft.previous=null;persist();root.querySelectorAll<HTMLButtonElement>('[data-action=speak],[data-action=polish-expression]').forEach(b=>b.disabled=b.dataset.action==='polish-expression'?!draft.text.trim()&&!draft.selected.length:!draft.text.trim());});
 root.addEventListener('keydown',e=>{if((e.target as HTMLElement).id==='player-expression'&&e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.isComposing){e.preventDefault();void submit();}});
 window.addEventListener('pagehide',cancel);
 return {view,click,cancel,get busy(){return !!request;},reset(){cancel();draft=undefined!;notice='';},relevant:()=>relevantClue(options.session())};
}
