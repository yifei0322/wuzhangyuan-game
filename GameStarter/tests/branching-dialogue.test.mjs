import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const build=resolve('GameStarter/web-demo/.build/GameStarter/web-demo/src');
const {BranchingSession}=await import(pathToFileURL(build+'/narrative/branching-session.js'));
const {evaluateDialogue,dialoguePrompt,referenceMatch,polishDialogue}=await import(pathToFileURL(build+'/narrative/branching-dialogue.js'));
for(const [dir,file]of [['chibi','chapter-chibi'],['jingzhou','chapter-five']]){
 const story=JSON.parse(readFileSync(`content/chapters/${dir}/${file}.story.json`));
 const session=()=>{const s=new BranchingSession(story);while(!s.node.choices)s.apply('next');return s;};
 test(`${dir}: references are actual acquired facts; missing/future references cannot trigger API or advance`,async()=>{
  const s=session(),before=s.snapshot(),api={respond(){throw Error('must not call');}};
  for(const clues of [['future']])assert.deepEqual(await evaluateDialogue(s,'先请军吏查验',clues,new AbortController().signal,api),{kind:'clarify',reason:'evidence'});
  assert.deepEqual(s.snapshot(),before);
  assert.equal(s.apply('say:'+JSON.stringify({choice:'a',text:'请查验',clues:['future'],method:'ai'})),false);
 });
 test(`${dir}: semantics can select authored outcomes, never model scores or new branches`,async()=>{
  const s=session(),text='先核对清楚再办，别把尚未答应的事说成已经准了。';
  const prompt=dialoguePrompt(s,text,s.clues);assert.ok(prompt.includes(text));assert.ok(!prompt.includes('requirements'));assert.ok(!prompt.includes('effects'));assert.ok(!prompt.includes('END-'));assert.ok(!prompt.includes('RESOLVE-'));
  const result=await evaluateDialogue(s,text,s.clues,new AbortController().signal,{respond:async()=>({text:JSON.stringify({kind:'accept',choice:'b',scores:{proof:999}})})});assert.deepEqual(result,{kind:'accept',choice:'b'});
  assert.ok(s.apply('say:'+JSON.stringify({choice:result.choice,text,clues:s.clues,method:'ai'})));assert.ok(Object.values(s.scores).every(n=>n<=2));
  const restored=new BranchingSession(story,s.snapshot());assert.equal(restored.utterances[0].text,text);assert.deepEqual(restored.scores,s.scores);
  await assert.rejects(evaluateDialogue(session(),text,session().clues,new AbortController().signal,{respond:async()=>({text:'{"kind":"accept","choice":"invented"}'})}));
 });
 test(`${dir}: cancellation, failure and unclear speech do not mutate plot; references require exact local wording`,async()=>{
  const s=session(),before=s.snapshot();assert.equal(referenceMatch(s,s.node.choices[0].text)?.id,'a');assert.equal(referenceMatch(s,'不'+s.node.choices[0].text),undefined);
  const controller=new AbortController();await assert.rejects(evaluateDialogue(s,'说一句不同的话',s.clues,controller.signal,{respond:async()=>{controller.abort();return{text:'{"kind":"accept","choice":"a"}'};}}));
  assert.deepEqual(await evaluateDialogue(s,'我不知道',s.clues,new AbortController().signal,{respond:async()=>({text:'{"kind":"clarify","reason":"unclear"}'})}),{kind:'clarify',reason:'unclear'});
  await assert.rejects(evaluateDialogue(s,'我再想想',s.clues,new AbortController().signal,{respond:async()=>{throw Error('network');}}));assert.deepEqual(s.snapshot(),before);
 });
}
test('polish returns draft only and handles malformed or late responses',async()=>{
 assert.equal(await polishDialogue('请核对回信',[],new AbortController().signal,{respond:async()=>({text:'{"text":"烦请先核对回信。"}'})}),'烦请先核对回信。');
 await assert.rejects(polishDialogue('请核对回信',[],new AbortController().signal,{respond:async()=>({text:'not-json'})}));
});
test('provider rejection categories normalize only to clarification, never success',async()=>{
 const story=JSON.parse(readFileSync('content/chapters/jingzhou/chapter-five.story.json'));const s=new BranchingSession(story);while(!s.node.choices)s.apply('next');
 const result=await evaluateDialogue(s,'朝廷令失踪者复活',s.clues,new AbortController().signal,{respond:async()=>({text:'{"kind":"unsupported","reason":"evidence"}'})});assert.deepEqual(result,{kind:'clarify',reason:'unsupported'});assert.equal(s.actionCount,2);
});
test('semantic context includes the actual prior NPC response and survives replay without leaking the other branch',()=>{
 const story=JSON.parse(readFileSync('content/chapters/chibi/chapter-chibi.story.json')),s=new BranchingSession(story);while(!s.node.choices)s.apply('next');
 const source=s.node,chosen=story.nodes.find(n=>n.id===source.choices[0].next),other=story.nodes.find(n=>n.id===source.choices[1].next);
 s.apply('say:'+JSON.stringify({choice:'a',text:'先找负责接信的军吏',clues:s.clues,method:'reference'}));s.apply('next');while(!s.node.choices)s.apply('next');
 const prompt=dialoguePrompt(s,'照刚才那样交接',s.clues);assert.ok(prompt.includes(chosen.text));assert.ok(!prompt.includes(other.text));
 assert.deepEqual(new BranchingSession(story,s.snapshot()).transcript,s.transcript);
});
test('unresolved fifth-chapter fates are not published as confirmed deaths',()=>{
 const story=JSON.parse(readFileSync('content/chapters/jingzhou/chapter-five.story.json'));
 for(const n of story.nodes.filter(n=>n.ending)){assert.equal(n.people[0].fate,n.success&&n.ending!=='evacuate-ready'?'saved':'unknown');}
});
