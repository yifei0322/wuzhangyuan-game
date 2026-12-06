import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
const build=process.env.GAME_TEST_BUILD||resolve('GameStarter/web-demo/.build');
const {BranchingSession}=await import(pathToFileURL(build+'/GameStarter/web-demo/src/narrative/branching-session.js'));
const {polishDialogue,clarificationText}=await import(pathToFileURL(build+'/GameStarter/web-demo/src/narrative/branching-dialogue.js'));
const story=JSON.parse(fs.readFileSync('content/chapters/chibi/chapter-chibi.story.json'));
const signal=()=>new AbortController().signal;
function scene(id){const s=new BranchingSession(story);while(s.node.id!==id){assert.ok(s.apply(s.node.choices?'a':'next'));}return s;}
test('clue-only polish uses the present request, validates the draft, and does not advance the story',async()=>{
 const s=scene('CB-S01-D2'),before=s.snapshot();let count=0;
 const text=await polishDialogue('',s.clues.map(id=>story.clues[id]),signal(),{respond:async request=>{count++;if(count===1){assert.match(request.text,/我是跑腿传信的/);assert.match(request.text,/待执行/);assert.doesNotMatch(request.text,/"effects"|"requirements"/);return {text:JSON.stringify({text:'信我先拿着，请你带我去找接信的人。'})};}return {text:'{"kind":"accept","choice":"b"}'};}},s);
 assert.equal(text,'信我先拿着，请你带我去找接信的人。');assert.equal(count,2);assert.deepEqual(s.snapshot(),before);
});
test('unusable clue summaries are regenerated with the current scene clarification',async()=>{
 const s=scene('CB-S01-D2');let count=0;
 const text=await polishDialogue('',[story.clues[s.clues[0]]],signal(),{respond:async request=>{count++;if(count===1)return{text:'{"text":"伤兵让我送信，还没有答复。"}'};if(count===2)return{text:'{"kind":"clarify","reason":"unclear","missing":"action"}'};if(count===3){assert.match(request.text,/少年想替你拿信/);return{text:'{"text":"信由我拿着，请你领路。"}'};}return{text:'{"kind":"accept","choice":"b"}'};}},s);
 assert.equal(text,'信由我拿着，请你领路。');assert.equal(count,4);
});
test('failed or invented generated plans never become an accepted draft or alter progress',async()=>{
 const s=scene('CB-S01-D2'),before=s.snapshot();let count=0;
 await assert.rejects(polishDialogue('',s.clues,signal(),{respond:async()=>({text:++count%2?' {"text":"鲁肃已授权我放船。"}':'{"kind":"clarify","reason":"unsupported"}'})},s),/未能回应当前问话/);
 assert.deepEqual(s.snapshot(),before);
});
test('editing an existing response preserves the chosen intent without substituting a plan',async()=>{
 const s=scene('CB-S01-D2');let count=0;
 assert.equal(await polishDialogue('信别拿走，你领路。',s.clues,signal(),{respond:async request=>{count++;assert.match(request.text,/不能替换玩家选择/);assert.doesNotMatch(request.text,/"availablePlans"/);return{text:'{"text":"信由我拿着，劳烦你领路。"}'};}},s),'信由我拿着，劳烦你领路。');assert.equal(count,1);
});
test('malformed replies and cancellation keep story unchanged',async()=>{
 const s=scene('CB-S01-D2'),before=s.snapshot(),c=new AbortController();
 await assert.rejects(polishDialogue('',s.clues,signal(),{respond:async()=>({text:'oops'})},s),/润色未完成/);
 await assert.rejects(polishDialogue('',s.clues,c.signal,{respond:async()=>{c.abort();return{text:'{"text":"信先留我手上。"}'};}},s),{name:'AbortError'});assert.deepEqual(s.snapshot(),before);
});
test('clarification names the immediate decision without asserting a person was already selected',()=>{
 for(const id of ['CB-S01-D1','CB-S01-D2']){const s=scene(id),text=clarificationText(s,{kind:'clarify',reason:'unclear',missing:'action'});assert.doesNotMatch(text,/人选已经说清|请他查什么|看看怎么说/);assert.match(text,id.endsWith('D1')?/船家/:/少年/);}
});
