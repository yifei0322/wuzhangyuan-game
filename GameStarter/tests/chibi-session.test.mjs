import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const build=resolve(process.env.GAME_BUILD||'GameStarter/web-demo/.build');
const {BranchingSession}=await import(pathToFileURL(resolve(build,'GameStarter/web-demo/src/narrative/branching-session.js')));
for(const [dir,file,minimum] of [['chibi','chapter-chibi',[400,100,10,20]],['jingzhou','chapter-five',[300,80,8,15]]]){
 const story=JSON.parse(readFileSync(`content/chapters/${dir}/${file}.story.json`));
 test(`${dir}: authored scale, no orphan nodes or dialogue cycles`,()=>{
  [story.nodes.length,story.nodes.filter(n=>n.choices).length,story.nodes.filter(n=>n.ending).length,Object.keys(story.clues).length].forEach((n,i)=>assert.ok(n>=minimum[i]));
  const index=new Map(story.nodes.map(n=>[n.id,n])),visited=new Set(),stack=new Set();
  function visit(id){if(stack.has(id)){assert.ok(id.endsWith('-EXPLORE'),'unbounded narrative cycle '+id);return;}if(visited.has(id))return;const n=index.get(id);assert.ok(n,id);stack.add(id);for(const next of [n.next,...(n.choices??[]).map(c=>c.next),...(n.routes??[]).map(r=>r.next)].filter(Boolean))visit(next);stack.delete(id);visited.add(id);}
  visit(story.start);assert.equal(visited.size,story.nodes.length);
 });
 test(`${dir}: every ending has a playable witness; long saves replay`,()=>{
  const reached=new Set();let random=11030;const rng=()=>((random=(Math.imul(random,1664525)+1013904223)>>>0)/4294967296);
  const council=story.nodes.find(n=>n.id.endsWith('COUNCIL'));
  for(const plan of council.choices.filter(c=>story.nodes.find(n=>n.id===c.next)?.routes)){
   const router=story.nodes.find(n=>n.id===plan.next),requirements=router.routes[0].when;
   for(const success of [true,false]){
    let witness;
    for(let attempt=0;attempt<120&&!witness;attempt++){
     const s=new BranchingSession(story);
     while(!s.node.ending){
      const n=s.node;let action='next';
      if(n.bridge){assert.equal(s.apply('next'),false);assert.equal(s.apply('reports-done:7:6'),false);assert.ok(s.apply('reports-start:7'));assert.equal(s.apply('reports-done:8:6'),false);action=`reports-done:7:${success?6:0}`;}
      else if(n.id===council.id)action=plan.id;
      else if(n.id.endsWith('-EXPLORE'))action=success&&!s.clues.includes(router.routes[0].requires[0])?'inspect-'+plan.id:'finish';
      else if(n.id.includes('-INV-')&&n.choices)action=success?'verify':'defer';
      else if(n.choices){
       const weight=c=>Object.entries(c.effects??{}).reduce((v,[k,x])=>v+x*Math.max(0,(requirements[k]??0)-s.scores[k]),0);
       action=success&&rng()>.12?[...n.choices].sort((a,b)=>weight(b)-weight(a))[0].id:n.choices[Math.floor(rng()*n.choices.length)].id;
      }
      assert.ok(s.apply(action),`${n.id} ${action}`);assert.ok(s.actionCount<500);
     }
     if(s.node.success===success)witness=s;
    }
    assert.ok(witness,`${plan.id} success=${success} unreachable`);reached.add(witness.node.ending);
    assert.ok(witness.actionCount>200);const restored=new BranchingSession(story,witness.snapshot());assert.equal(restored.node.id,witness.node.id);assert.deepEqual(restored.scores,witness.scores);assert.deepEqual(restored.clues,witness.clues);assert.ok(restored.clues.length<=Object.keys(story.clues).length);assert.equal(restored.scores.investigations,success?1:0);assert.equal(restored.apply('next'),false);
   }
  }
  assert.equal(reached.size,minimum[2]);
 });
 test(`${dir}: invalid and old saves fail without inventing actions`,()=>{
  const s=new BranchingSession(story),before=s.snapshot();assert.equal(s.apply('invented'),false);assert.deepEqual(s.snapshot(),before);
  for(const change of [{schemaVersion:1},{contentVersion:'old'},{chapterId:'unknown'},{actions:['invented']},{actions:Array(2001).fill('next')}])assert.throws(()=>new BranchingSession(story,{...before,...change}));
 });
}
test('expanded outcomes reach the campaign ledger; the six-report midpoint does not complete chapter five',async()=>{
 const {collectCampaign}=await import(pathToFileURL(resolve(build,'GameStarter/web-demo/src/campaign/collect.js')));
 const {chapterAccess}=await import(pathToFileURL(resolve(build,'GameStarter/web-demo/src/chapters/progression.js')));
 const values=new Map(),store={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 const read=async url=>JSON.parse(readFileSync(resolve(build,'.'+url)));
 const story=await read('/story/chapter-five.story.json'),s=new BranchingSession(story);
 while(!s.node.bridge)s.apply(s.node.choices?.[0].id??'next');s.apply('reports-start:123');store.setItem('jingzhou-expanded-v1',JSON.stringify(s.snapshot()));
 store.setItem('jingzhou-chapter-five-v1',JSON.stringify({schemaVersion:1,chapterId:'jingzhou',contentVersion:'any',seed:123,actions:[{type:'settle'}]}));
 assert.equal(chapterAccess(store,await read('/story/chapter-access.json')).jingzhou.completed,false);
 assert.equal((await collectCampaign(store,read)).results[4].status,'in-progress');
 s.apply('reports-done:123:6');while(!s.node.ending)s.apply(s.node.id.endsWith('-EXPLORE')?'finish':s.node.choices?.find(c=>s.choiceAvailable(c))?.id??'next');store.setItem('jingzhou-expanded-v1',JSON.stringify(s.snapshot()));
 const result=(await collectCampaign(store,read)).results[4];assert.equal(result.status,'completed');assert.equal(result.ending,s.node.ending);assert.deepEqual(result.people,s.node.people);
});
