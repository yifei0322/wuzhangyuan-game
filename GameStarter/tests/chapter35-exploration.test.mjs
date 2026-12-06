import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {BranchingSession} from '../web-demo/.build/GameStarter/web-demo/src/narrative/branching-session.js';
import {evaluateDialogue,dialoguePrompt} from '../web-demo/.build/GameStarter/web-demo/src/narrative/branching-dialogue.js';
for(const [dir,file,p] of [['chibi','chapter-chibi','CB'],['jingzhou','chapter-five','JZ']]){
 const story=JSON.parse(fs.readFileSync(`content/chapters/${dir}/${file}.story.json`));
 function toHub(){const s=new BranchingSession(story);while(s.node.id!==p+'-EXPLORE'){if(s.node.bridge){s.apply('reports-start:8');s.apply('reports-done:8:6');}else assert.ok(s.apply(s.node.choices?.[0].id??'next'));}return s;}
 test(`${dir}: finite investigations, no repeated rewards, source-backed clues and replay`,()=>{
  const s=toHub(),ids=s.node.choices.filter(c=>c.id.startsWith('inspect-')).map(c=>c.id);
  for(const id of ids.slice(0,3)){assert.ok(s.apply(id));assert.ok(s.apply('verify'));assert.ok(s.node.clue);assert.ok(s.clues.includes(s.node.clue));s.apply('next');const before=s.snapshot();assert.equal(s.apply(id),false);assert.deepEqual(s.snapshot(),before);}
  assert.equal(s.scores.investigations,3);assert.equal(s.apply(ids[3]),false);assert.equal(s.decision.choices.filter(c=>c.enabled).length,1);
  const restored=new BranchingSession(story,s.snapshot());assert.equal(restored.apply(ids[0]),false);assert.ok(restored.apply('finish'));assert.ok(restored.readiness.length>=4);
 });
 test(`${dir}: an unverified fact cannot be replaced with maximum preparation`,()=>{
  const s=toHub();s.apply('finish');Object.keys(s.scores).forEach(k=>s.scores[k]=999);
  assert.ok(s.readiness.every(r=>r.missingFacts.length===1));s.apply(s.node.choices[0].id);assert.equal(s.node.success,false);
 });
 test(`${dir}: no mandatory reference tag and same-node clarification only`,async()=>{
  const s=new BranchingSession(story);while(!s.node.choices)s.apply('next');
  const turns=[{text:'先派人去核对',reason:'还需说明核对什么'}];
  const result=await evaluateDialogue(s,'查接信人的身份',[],new AbortController().signal,{respond:async({text})=>{assert.ok(text.includes(turns[0].text));return {text:'{"kind":"accept","choice":"a"}'};}},turns);
  assert.equal(result.kind,'accept');assert.ok(s.apply('say:'+JSON.stringify({choice:'a',text:'先核对来处',clues:[],method:'ai'})));
  assert.ok(!dialoguePrompt(s,'补充',[]).includes(turns[0].text));
 });
}
