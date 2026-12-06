import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const {BranchingSession}=await import(pathToFileURL(resolve('GameStarter/web-demo/.build/GameStarter/web-demo/src/narrative/branching-session.js')));
const stories=['baidi/chapter-six','luofengpo/chapter-seven-expanded'].map(p=>JSON.parse(fs.readFileSync('content/chapters/'+p+'.story.json')));
for(const story of stories){
 test(story.chapterId+' has actual reachable endings, replayable paths and bounded investigations',()=>{
  assert.ok(story.nodes.length>=355);assert.ok(story.nodes.filter(n=>n.choices).length>=27);assert.ok(Object.keys(story.clues).length>=12);assert.ok(story.nodes.reduce((s,n)=>s+n.text.length,0)>=8209);
  const endings=new Map();let seed=1703;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let run=0;run<2400;run++){
   const session=new BranchingSession(story);const priority=Object.keys(story.scoreLabels)[run%4];
   for(let step=0;step<650&&!session.node.ending;step++){
    const n=session.node;let action='next';
    if(n.choices){const choices=n.choices.filter(c=>session.choiceAvailable(c));assert.ok(choices.length,n.id+' deadlock');
     const preferred=choices.filter(c=>c.effects?.[priority]);let c=(preferred.length&&rand()<.75?preferred:choices);c=c[Math.floor(rand()*c.length)];
     action=c.id;
    }
    assert.ok(session.apply(action),n.id+':'+action);
   }
   if(session.node.ending&&!endings.has(session.node.ending))endings.set(session.node.ending,session.snapshot());
  }
  assert.deepEqual([...endings.keys()].sort(),story.nodes.filter(n=>n.ending).map(n=>n.ending).sort());
  for(const [ending,save]of endings){const restored=new BranchingSession(story,save);assert.equal(restored.node.ending,ending);assert.equal(restored.apply('next'),false);if(restored.retryTarget){const target=restored.retryTarget;const retried=restored.retry();assert.equal(retried.node.id,target);assert.ok(retried.actionCount<restored.actionCount);assert.ok(Object.keys(retried.scores).every(k=>retried.scores[k]<=restored.scores[k]));}if(restored.node.success&&restored.node.requirements){assert.ok(restored.meets(restored.node.requirements));assert.ok(restored.node.requiredClues.every(c=>restored.clues.includes(c)));}}
  fs.mkdirSync('outputs/overnight-1203',{recursive:true});fs.writeFileSync('outputs/overnight-1203/'+story.chapterId+'-ending-routes.json',JSON.stringify(Object.fromEntries(endings),null,2));
 });
 test(story.chapterId+' rejects unearned clues, invented choices and replay corruption',()=>{
  const session=new BranchingSession(story);while(!session.node.choices)assert.ok(session.apply('next'));
  const before=session.snapshot(),choice=session.node.choices[0].id;
  assert.equal(session.apply('say:'+JSON.stringify({text:'请核实后再办。',choice,method:'ai',clues:['invented-clue']})),false);
  assert.equal(session.apply('invented-action'),false);assert.deepEqual(session.snapshot(),before);
  assert.throws(()=>new BranchingSession(story,{...before,actions:[...before.actions,'invented-action']}));
  assert.ok(session.apply('say:'+JSON.stringify({text:session.node.choices[0].text,choice,method:'reference',clues:session.clues.slice(0,1)})));
  assert.deepEqual(new BranchingSession(story,session.snapshot()).snapshot(),session.snapshot());
 });
}
