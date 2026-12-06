import { BranchingSession, type Story } from './narrative/branching-session';
import { JingzhouSession, type Story as Reports } from './chapters/chapter-five/session';
import { createBranchingExpression } from './game/branching-expression';
import { initializeRuntimeMode, RUNTIME_MODE_KEY } from './runtime-mode';
import { openAISetup } from './game/ai-setup-dialog';
import { frameModal, recordsPanelHTML, savePanelHTML, type ModalPage } from './game-ui-panels';
import { esc } from './game/view-common';
import { prepareExpandedHistory } from './campaign/expanded-history';
import { recordAchievements } from './achievements/storage';
import { recordChapterHistory } from './chapters/progression';

export async function startBranchingChapter(chapter:Story['chapterId']){
 const root=document.querySelector<HTMLElement>('#game-root')!;
 const style=document.createElement('link');style.rel='stylesheet';style.href='/chibi.css';document.head.append(style);
 const configs={chibi:['chibi-chapter-three-v1','第三章','chapter-chibi','yiling','第四章 · 夷陵'],jingzhou:['jingzhou-expanded-v1','第五章','chapter-five','baidi','第六章 · 白帝城'],baidi:['baidi-expanded-v1','第六章','chapter-six','luofengpo','第七章 · 庞统'],luofengpo:['luofengpo-expanded-v1','第七章','chapter-seven-expanded','','']};
 const [key,number,filename,onward,onwardTitle]=configs[chapter];
 try{
  await initializeRuntimeMode();
  const response=await fetch(`/story/${filename}.story.json`);if(!response.ok)throw Error('本章未载入，请刷新重试');
  const story=await response.json() as Story;
  await prepareExpandedHistory(story,key);
  if(!localStorage.getItem(key+':run'))localStorage.setItem(key+':run',crypto.randomUUID());
  let session=new BranchingSession(story),notice='',blocked=false,background='',reportStory:Reports|undefined;
  let expected=localStorage.getItem(key),overlay='',overlayPage:ModalPage='history',overlayTitle='',focusReturn='';
  let overwriteSlot='';
  const expression=createBranchingExpression(root,{key,session:()=>session,blocked:()=>blocked,render,commit:advance});
  try{if(expected)session=new BranchingSession(story,JSON.parse(expected));}catch(e){blocked=true;notice=e instanceof Error?e.message:'旧记录无法读取，原进度仍保留';}
  if(chapter==='jingzhou'){const r=await fetch('/story/chapter-five.reports.json');if(!r.ok)throw Error('六份军报未载入');reportStory=await r.json();}
  try{const media=await(await fetch('/media/manifest.json')).json();background=media.scenes.relay_tent||media.scenes.camp_gate||'';background=`/chapter-art/${chapter}.png`;}catch{/* Text remains playable. */}
  function save(next:BranchingSession){try{
   if(localStorage.getItem(key)!==expected)throw Error('另一窗口已更新进度，请刷新同步');
   const raw=JSON.stringify(next.snapshot());localStorage.setItem(key,raw);if(localStorage.getItem(key)!==raw)throw Error('进度未能保存');expected=raw;session=next;
   recordChapterHistory(chapter,!!session.node.ending&&session.node.success===true);
   if(chapter==='luofengpo'&&session.node.success&&session.node.ending)recordAchievements(['luofengpo-'+session.node.ending],key+':'+(localStorage.getItem(key+':run')||'initial'));return true;
  }catch(e){blocked=true;notice=(e instanceof Error?e.message:'保存失败')+'。当前未继续推进。';return false;}}
  function reportResult(){if(!reportStory||session.reportSeed===null)return null;try{const raw=JSON.parse(localStorage.getItem('jingzhou-chapter-five-v1')||'null');if(raw?.seed!==session.reportSeed)return null;return new JingzhouSession(reportStory,raw.seed,raw).result;}catch{return null;}}
  function render(){
   const n=session.node;root.dataset.chapter=chapter;root.dataset.node=n.id;
   const hud=`<header class="game-hud dialogue-hud"><div class="dialogue-place">${number} · ${esc(n.scene||story.title)}${n.place?' · '+esc(n.place):''}</div><nav><button data-branch="records">记录</button><button data-branch="saves">存档</button><button data-branch="menu">菜单</button></nav></header>`;
   const clues=`<details class="chibi-clues"><summary>${n.clue?`记下线索 · ${esc(story.clueTitles?.[n.clue]??n.scene??'新消息')}`:`线索 · ${session.clues.length}`}</summary>${session.clues.map(id=>`<p>${esc(story.clues[id])}</p>`).join('')||'<p>尚未获得线索。</p>'}</details>`;
   let body='';
   if(n.ending){const facts=(n.requiredClues??[]).map(id=>`<li>${session.clues.includes(id)?'已核实':'未落实'}：${esc(story.clues[id])}</li>`).join('');const explanation=Object.entries(n.requirements??{}).map(([k,v])=>`<li>${esc(k==='judged'?'六报判断':story.scoreLabels[k])}：${k==='judged'?session.judged:session.scores[k]} / 需要 ${v}</li>`).join('');
    body=`<section class="ending-copy"><span class="ending-kicker">${number} · ${esc(n.plan||'')}</span><h1>${esc(n.speaker)}</h1><p>${esc(n.text)}</p><details><summary>查看本次部署的依据</summary><p>这些分值记录沿途选择侧重的准备，不代表史实中的兵数或物资数量。</p><ul>${explanation}${facts}</ul><p>达到全部条件才能落实所选部署；没有达成的准备会带来另一种后果。</p></details><div class="ending-actions">${session.retryTarget?'<button data-branch="retry">回到本次交涉</button>':''}<button data-branch="restart">再走一条路</button>${onward?`<a href="/?chapter=${onward}">前往${onwardTitle}</a>`:'<a href="/?chapter=wuzhang">回望第一章 · 五丈原</a>'}<a href="/?view=chapters">返回舆图</a></div></section>`;
   }else if(n.bridge){const result=reportResult();body=`<section class="dialogue-box"><span class="dialogue-speaker">关羽</span><p>${esc(n.text)}</p><p>${result?`本轮六报已判断完毕，正确 ${result.judged} 份。`:'每人最多问三次，最多暂缓两人；六份判断完成后返回本章。'}</p><button data-branch="reports">${result?'带着六报判断继续':'进入六报问讯'}</button></section>`;
   }else if(session.decision)body='';
   else body=`<section class="dialogue-box dialogue-advance" data-branch="next" tabindex="0"><span class="dialogue-speaker">${esc(n.speaker)}</span><span class="dialogue-reading"><span class="dialogue-text" id="spoken-line">${esc(n.text)}</span></span></section>`;
   root.innerHTML=session.decision?expression.view(hud,background):`<main class="game-scene chibi-scene ${n.ending?'chapter-ending':''}" data-phase="${n.ending?'ending':session.decision?'choice':'dialogue'}"><div class="scene-image" style="background-image:url('${esc(background)}')"></div><div class="scene-shade"></div>${hud}${clues}<div class="chibi-content">${session.actionCount===0?`<p class="branch-premise">${esc(story.premise)}</p>`:''}${body}${notice?`<p role="status">${esc(notice)}</p>`:''}</div>${!n.ending&&!session.decision&&!n.bridge?'<p class="dialogue-key-hint">点击画面继续 · 空格</p>':''}</main>`;
   if(blocked&&session.decision)root.insertAdjacentHTML('beforeend',`<p class="branch-blocked" role="status">${esc(notice)}</p>`);
   if(overlay){root.querySelector<HTMLElement>('main')!.inert=true;root.insertAdjacentHTML('beforeend',frameModal(overlayTitle,overlay,overlayPage));root.querySelector<HTMLElement>('.game-modal button')?.focus();}
   if(blocked||expression.busy)root.querySelectorAll<HTMLButtonElement>('[data-branch="reports"],[data-action="speak"]').forEach(b=>b.disabled=true);
  }
  function advance(action:string){if(blocked||overlay)return false;const next=new BranchingSession(story,session.snapshot());if(next.apply(action)){notice='';const ok=save(next);render();return ok;}return false;}
  function show(title:string,html:string,page:ModalPage='history'){expression.cancel();focusReturn=(document.activeElement as HTMLElement)?.dataset.branch||'';overlayTitle=title;overlay=html;overlayPage=page;render();}
  function close(){overlay='';overwriteSlot='';render();root.querySelector<HTMLElement>(`[data-branch="${focusReturn}"]`)?.focus();}
  function backup(){const raw=localStorage.getItem(key);if(raw){const name=`${key}:backup:${Date.now()}`;localStorage.setItem(name,raw);if(localStorage.getItem(name)!==raw)throw Error('备份失败');}return raw;}
  function slots(){return savePanelHTML([1,2,3].map(i=>{let slot:any;try{slot=JSON.parse(localStorage.getItem(`${key}:manual:${i}`)||'null');}catch{}return {key:`${key}:manual:${i}`,manualIndex:i,exists:!!slot,chapterTitle:number,sceneTitle:slot?.scene,savedAt:slot?.at,sceneImage:background,overwrite:overwriteSlot===String(i)};}),{canStore:!blocked});}
  root.addEventListener('click',e=>{
   const el=e.target as HTMLElement,button=el.closest<HTMLElement>('button');const command=el.closest<HTMLElement>('[data-branch]')?.dataset.branch;
   if(button?.dataset.action==='close-modal'){close();return;}
   if(overlay){
    const slot=button?.dataset.storeSlot,load=button?.dataset.loadSlot;
    try{
     if(slot&&!blocked){const slotKey=`${key}:manual:${slot}`;if(localStorage.getItem(slotKey)&&overwriteSlot!==slot){overwriteSlot=slot;overlay=slots();render();return;}localStorage.setItem(slotKey,JSON.stringify({save:session.snapshot(),draft:localStorage.getItem(key+':expression'),history:localStorage.getItem(key+':history'),run:localStorage.getItem(key+':run'),scene:session.node.scene,at:Date.now()}));overwriteSlot='';overlay=slots();render();}
     else if(load){const data=JSON.parse(localStorage.getItem(`${key}:manual:${load}`)||'null');if(!data?.save)throw Error('Invalid save');const next=new BranchingSession(story,data.save);expected=backup();blocked=false;overlay='';if(save(next)){if(data.run)localStorage.setItem(key+':run',data.run);if(data.history)localStorage.setItem(key+':history',data.history);localStorage.removeItem(key+':expression');if(typeof data.draft==='string')localStorage.setItem(key+':expression',data.draft);expression.reset();render();if(chapter==='luofengpo')location.reload();}}
     else if(command==='restart-confirm'){expected=backup();blocked=false;notice='';overlay='';if(save(new BranchingSession(story))){localStorage.setItem(key+':run',crypto.randomUUID());localStorage.removeItem(key+':history');localStorage.removeItem(key+':expression');expression.reset();}render();if(chapter==='luofengpo')location.reload();}
     else if(command==='retry'){expected=backup();if(save(session.retry())){localStorage.removeItem(key+':expression');expression.reset();render();}return;}
   if(command==='restart'){show('重玩本章',`<p>先备份本章当前进度，再从头开始。其他章节不受影响。</p><button class="folio-button" data-branch="restart-confirm">备份并重玩</button>`,'new');}
     else if(command==='ai'){close();openAISetup(render);}
    }catch{overlay+='<p role="status">未能保存或读取，当前进度未覆盖。</p>';render();}
    return;
   }
   if(session.decision&&expression.click(el))return;
   if(command==='menu'){show('菜单','<button class="folio-button" data-branch="ai">配置 AI</button><button class="quiet-button" data-branch="restart">重玩本章</button><p><a href="/?view=chapters">返回舆图</a></p>','pause');return;}
   if(command==='saves'){show('存档',slots(),'saves');return;}
   if(command==='records'){
    const records=session.transcript;
    show('记录',recordsPanelHTML(records));return;
   }
   if(command==='retry'){expected=backup();if(save(session.retry())){localStorage.removeItem(key+':expression');expression.reset();render();}return;}
   if(command==='restart'){show('重玩本章','<p>先备份本章当前进度，再从头开始。</p><button class="folio-button" data-branch="restart-confirm">备份并重玩</button>','new');return;}
   if(el.closest('a,details')||expression.busy)return;
   if(command==='reports'&&!blocked){const result=reportResult();if(result){advance(`reports-done:${session.reportSeed}:${result.judged}`);return;}if(session.reportSeed===null)advance(`reports-start:${crypto.getRandomValues(new Uint32Array(1))[0]}`);if(!blocked&&session.reportSeed!==null)location.assign(`/?chapter=jingzhou&part=reports&run=${session.reportSeed}`);return;}
   if(command==='next')advance('next');
  });
  document.addEventListener('keydown',e=>{
   if(overlay){if(e.key==='Escape'){e.preventDefault();close();}if(e.key==='Tab'){const controls=Array.from(root.querySelectorAll<HTMLElement>('.game-modal button:not(:disabled),.game-modal a[href]'));const first=controls[0],last=controls.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}return;}
   if(e.code!=='Space'||e.repeat||e.altKey||e.ctrlKey||e.metaKey||expression.busy||(e.target as HTMLElement)?.closest('button,a,summary,input,textarea,details'))return;e.preventDefault();advance('next');
  });
  window.addEventListener('storage',e=>{if(e.key===key){expression.cancel();blocked=true;notice='另一窗口已更新本章。请刷新同步，当前操作已暂停。';render();}else if(e.key===RUNTIME_MODE_KEY){expression.cancel();render();}});
  window.addEventListener('ai-settings-changed',()=>{expression.cancel();render();});
  if(!blocked)save(session);render();
 }catch(e){root.innerHTML=`<p role="alert">${esc(e instanceof Error?e.message:'章节未载入')}。<a href="/?view=chapters">返回舆图</a></p>`;}
}
