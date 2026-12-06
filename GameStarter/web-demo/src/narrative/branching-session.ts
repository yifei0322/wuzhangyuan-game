import type { Submission } from './branching-dialogue';
import { projectDecision } from './presentation';
export type Scores = Record<string, number>;
export type Choice = { id: string; text: string; next: string; requires?: string[]; requiresVisited?: string[]; excludesVisited?: string[]; ceiling?: Scores; effects?: Scores; reason?: string };
export type Node = { id: string; speaker: string; text: string; next?: string; clue?: string; choices?: Choice[]; ending?: string; success?: boolean; plan?: string; requirements?: Scores; requiredClues?: string[]; routes?: {when?: Scores; requires?: string[]; next: string}[]; bridge?: 'reports'; scene?: string; place?: string; dialogue?: {listener: string; clue?: string}; people?: {name: string; fate: 'saved'|'dead'|'unknown'; detail: string}[] };
export type Story = { version: string; chapterId: 'chibi'|'jingzhou'|'baidi'|'luofengpo'; start: string; title: string; premise: string; scoreLabels: Record<string,string>; clues: Record<string,string>; clueTitles?: Record<string,string>; nodes: Node[] };
export type Save = { schemaVersion: 2; chapterId: Story['chapterId']; contentVersion: string; actions: string[] };
export const MAX_ACTIONS = 2000;
/** Reconstruct a run from confirmed actions, never from saved score flags. */
export class BranchingSession {
 private actions: string[] = [];
 readonly transcript: {node:string; speaker:string; text:string}[] = [];
 readonly utterances: (Submission & {node:string})[] = [];
 private current: string;
 private found = new Set<string>();
 private index: Map<string, Node>;
 readonly scores: Scores;
 reportSeed: number | null = null;
 judged: number | null = null;
 constructor(readonly story: Story, saved?: unknown) {
  this.index=new Map(story.nodes.map(n=>[n.id,n]));this.scores=Object.fromEntries(Object.keys(story.scoreLabels).map(k=>[k,0]));
  if(this.index.size!==story.nodes.length||!this.index.has(story.start))throw Error('章节入口或编号错误');
  for(const n of story.nodes){
   const targets=[n.next,...(n.choices??[]).map(c=>c.next),...(n.routes??[]).map(r=>r.next)].filter(Boolean);
   if(!n.text||[!!n.next,!!n.choices?.length,!!n.ending,!!n.routes?.length].filter(Boolean).length!==1
    ||targets.some(id=>!this.index.has(id!))||(n.clue&&!story.clues[n.clue])||(n.bridge&&(story.chapterId!=='jingzhou'||!n.next))
    ||new Set(n.choices?.map(c=>c.id)).size!==(n.choices?.length??0)
    ||n.choices?.some(c=>c.requires?.some(id=>!story.clues[id])||c.requiresVisited?.some(id=>!this.index.has(id))||c.excludesVisited?.some(id=>!this.index.has(id))||Object.entries(c.ceiling??{}).some(([k,v])=>!(k in this.scores)||!Number.isSafeInteger(v)||v<0)||Object.entries(c.effects??{}).some(([k,v])=>!(k in this.scores)||!Number.isSafeInteger(v)||v<0))
    ||n.routes?.some(r=>r.requires?.some(id=>!story.clues[id]))||n.requiredClues?.some(id=>!story.clues[id])
    ||n.routes?.some(r=>Object.entries(r.when??{}).some(([k,v])=>(!(k in this.scores)&&k!=='judged')||!Number.isSafeInteger(v)))
    ||(n.routes&&(n.routes.filter(r=>!r.when).length!==1||n.routes.at(-1)?.when)))throw Error(`章节节点无效：${n.id}`);
  }
  this.current=story.start;this.arrive();
  if(saved!==undefined){const s=saved as Save;
   if(s?.schemaVersion!==2||s.chapterId!==story.chapterId||s.contentVersion!==story.version||!Array.isArray(s.actions)||s.actions.length>MAX_ACTIONS)throw Error('版本已更新，旧进度仍保留；请备份后重玩本章');
   for(const action of s.actions)if(typeof action!=='string'||!this.apply(action))throw Error('记录中的行动无法重放，未覆盖原存档');
  }
 }
 get node(){return this.index.get(this.current)!;}
 get clues(){return [...this.found];}
 get actionCount(){return this.actions.length;}
 /** Explicit local retry replays the prefix; it cannot keep points from the abandoned branch. */
 get retryTarget(){
  if(!this.node.ending||this.node.success)return undefined;
  const candidates=this.story.chapterId==='baidi'?['BD-COUNCIL']:this.story.chapterId==='luofengpo'
   ?[this.node.ending==='investigation-recipient'?'PT-Q2':this.node.ending==='investigation-motive'?'PT-Q4':this.node.ending==='investigation-truth'?'PT-Q6':'PT-S0']
   :[this.story.chapterId==='chibi'?'CB-COUNCIL':'JZ-COUNCIL'];
  return candidates.find(id=>this.transcript.some(t=>t.node===id));
 }
 retry(){
  const target=this.retryTarget;if(!target)throw Error('本次没有可恢复的交涉起点');
  const next=new BranchingSession(this.story);let saved:Save|undefined;
  for(const action of this.actions){if(next.node.id===target)saved=next.snapshot();if(!next.apply(action))throw Error('重试前的记录无法重放');}
  if(!saved)throw Error('没有找到重试起点');return new BranchingSession(this.story,saved);
 }
 choiceAvailable(c:Choice){return (c.requires??[]).every(id=>this.found.has(id))&&(c.requiresVisited??[]).every(id=>this.transcript.some(t=>t.node===id))&&!(c.excludesVisited??[]).some(id=>this.transcript.some(t=>t.node===id))&&Object.entries(c.ceiling??{}).every(([k,v])=>this.scores[k]<v);}
 get decision(){return this.node.choices?projectDecision(this.node,this.node.choices.map(c=>({...c,enabled:this.choiceAvailable(c)}))):undefined;}
 get readiness(){const node=this.node.id.endsWith('-EXPLORE')?this.index.get(this.node.id.replace('-EXPLORE','-COUNCIL'))!:this.node;return (node.choices??[]).flatMap(c=>{const route=this.index.get(c.next)?.routes?.[0];if(!route?.when)return [];return [{choice:c.id,text:c.text,missingFacts:(route.requires??[]).filter(id=>!this.found.has(id)).map(id=>this.story.clues[id]),gaps:Object.entries(route.when).filter(([k,v])=>(k==='judged'?(this.judged??-1):this.scores[k])<v).map(([k,v])=>`${k==='judged'?'六报判断':this.story.scoreLabels[k]} ${k==='judged'?this.judged:this.scores[k]} / ${v}`)}];});}
 meets(requirements:Scores){return Object.entries(requirements).every(([k,v])=>(k==='judged'?(this.judged??-1):this.scores[k])>=v);}
 private arrive(){const seen=new Set<string>();while(this.node.routes){if(seen.has(this.current))throw Error('章节跳转形成循环');seen.add(this.current);this.current=this.node.routes.find(r=>(!r.when||this.meets(r.when))&&(r.requires??[]).every(id=>this.found.has(id)))!.next;}if(this.node.clue)this.found.add(this.node.clue);this.transcript.push({node:this.node.id,speaker:this.node.speaker,text:this.node.text});}
 apply(action:string):boolean{
  if(this.node.ending||this.actions.length>=MAX_ACTIONS)return false;
  const originalAction=action;let spoken:Submission|undefined;
  if(action.startsWith('say:')){
   try{spoken=JSON.parse(action.slice(4));}catch{return false;}
   if(!spoken||!this.node.choices||typeof spoken.text!=='string'||!spoken.text.trim()||spoken.text.length>1500
    ||!['ai','reference'].includes(spoken.method)||!Array.isArray(spoken.clues)
    ||new Set(spoken.clues).size!==spoken.clues.length||spoken.clues.some(id=>!this.found.has(id))
    )return false;
   action=spoken.choice;
   if(!this.node.choices.some(c=>c.id===action))return false;
  }
  const sourceNode=this.node.id;
  if(this.node.bridge){
   const launch=/^reports-start:(\d+)$/.exec(action);
   if(launch&&this.reportSeed===null){const seed=Number(launch[1]);if(!Number.isSafeInteger(seed)||seed<0||seed>4294967295)return false;this.reportSeed=seed;this.actions.push(action);return true;}
   const done=/^reports-done:(\d+):(\d)$/.exec(action);
   if(!done||this.reportSeed===null||Number(done[1])!==this.reportSeed||Number(done[2])>6)return false;
   this.judged=Number(done[2]);this.current=this.node.next!;
  }else{
   const choice=this.node.choices?.find(c=>c.id===action&&this.choiceAvailable(c));
   const next=action==='next'?this.node.next:choice?.next;if(!next)return false;
   if(choice)for(const[k,v]of Object.entries(choice.effects??{}))this.scores[k]+=v;
   this.current=next;
  }
  if(spoken){this.utterances.push({...spoken,clues:[...spoken.clues],node:sourceNode});this.transcript.push({node:sourceNode,speaker:'我',text:spoken.text});}
  else{const chosen=this.index.get(sourceNode)?.choices?.find(c=>c.id===action);if(chosen)this.transcript.push({node:sourceNode,speaker:'我',text:chosen.text});}
  this.actions.push(originalAction);this.arrive();return true;
 }
 snapshot():Save{return{schemaVersion:2,chapterId:this.story.chapterId,contentVersion:this.story.version,actions:[...this.actions]};}
}
