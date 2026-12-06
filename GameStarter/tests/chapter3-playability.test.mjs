import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {BranchingSession} from '../web-demo/.build/GameStarter/web-demo/src/narrative/branching-session.js';
import {evaluateDialogue,dialoguePrompt} from '../web-demo/.build/GameStarter/web-demo/src/narrative/branching-dialogue.js';
const story=JSON.parse(fs.readFileSync('content/chapters/chibi/chapter-chibi.story.json'));
function hub(){const s=new BranchingSession(story);while(s.node.id!=='CB-EXPLORE')assert.ok(s.apply(s.node.choices?.[0].id??'next'));return s;}
test('第三章可从部署回查，暂缓事项可补办，不重复计次数或刷奖励',()=>{
 const s=hub();s.apply('inspect-people');s.apply('defer');s.apply('next');s.apply('finish');
 assert.ok(s.readiness.find(r=>r.choice==='people').missingFacts.length);
 assert.ok(s.apply('investigate'));assert.ok(s.apply('recheck-people'));
 const before={...s.scores};s.apply('return');s.apply('recheck-people');assert.deepEqual(s.scores,before);
 s.apply('verify');assert.equal(s.scores.care,before.care+4);assert.equal(s.scores.investigations,1);s.apply('next');
 assert.equal(s.apply('recheck-people'),false);assert.equal(s.apply('inspect-people'),false);
 assert.equal(s.apply('recheck-shore'),false);assert.equal(s.apply('inspect-shore'),true);
 const restored=new BranchingSession(story,s.snapshot());assert.deepEqual(restored.scores,s.scores);
 assert.deepEqual(restored.clues,s.clues);
});
test('三处上限仍允许补办已去过的事项，未去过的第四处不开放',()=>{
 const s=hub();for(const id of ['joint','people','supply']){s.apply('inspect-'+id);s.apply('defer');s.apply('next');}
 assert.equal(s.apply('inspect-quiet'),false);assert.ok(s.apply('recheck-joint'));s.apply('verify');s.apply('next');assert.equal(s.scores.investigations,3);
});
test('第三章调查提议不要求未来线索；缺项、断网、格式错误都不消耗行动',async()=>{
 const s=hub();s.apply('inspect-people');const before=s.snapshot(),scores={...s.scores},clues=[...s.clues];
 const prompt=dialoguePrompt(s,'先去问军医',[]);assert.match(prompt,/不能要求他先拥有调查完成/);
 assert.deepEqual(await evaluateDialogue(s,'军医',[],new AbortController().signal,{respond:async()=>({text:'{"kind":"clarify","reason":"unclear","missing":"action"}'})}),{kind:'clarify',reason:'unclear',missing:'action'});
 await assert.rejects(evaluateDialogue(s,'请军医查接收人数',[],new AbortController().signal,{respond:async()=>{throw Error('网络故障');}}));
 await assert.rejects(evaluateDialogue(s,'请军医查接收人数',[],new AbortController().signal,{respond:async()=>({text:'invalid'})}));
 assert.deepEqual(s.snapshot(),before);assert.deepEqual(s.scores,scores);assert.deepEqual(s.clues,clues);
 assert.ok(!s.clues.includes('CB-FACT-people'));
 const result=await evaluateDialogue(s,'请他当面核对能接收的人数',[],new AbortController().signal,{respond:async({text})=>{assert.match(text,/军医/);return {text:'{"kind":"accept","choice":"verify"}'};}},[{text:'军医',reason:'准备请他查什么？'}]);
 assert.equal(result.kind,'accept');assert.ok(!s.clues.includes('CB-FACT-people'));
 assert.ok(s.apply('say:'+JSON.stringify({choice:result.choice,text:'请他当面核对能接收的人数',clues:[],method:'ai'})));assert.ok(s.clues.includes('CB-FACT-people'));
});
test('第一轮小甲明确提供急报接报人入口',()=>{
 const one=JSON.parse(fs.readFileSync('content/chapters/wuzhang/chapter-one.branch.json'));
 const c=one.nodes.find(n=>n.id==='C01-GUARD-1').choices.find(c=>c.id==='decision');
 assert.equal(c.label,'若有急报，谁能处理？');assert.equal(c.target,'C01-HINT-JIANG');
});
