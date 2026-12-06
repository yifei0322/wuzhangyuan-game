import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {BranchingSession} from '../web-demo/.build/GameStarter/web-demo/src/narrative/branching-session.js';
import {polishDialogue} from '../web-demo/.build/GameStarter/web-demo/src/narrative/branching-dialogue.js';
const story=JSON.parse(fs.readFileSync('content/chapters/chibi/chapter-chibi.story.json'));
test('第三章先交代身份和托付，通过人物问答取得线索，再进入首次表达',()=>{
 const s=new BranchingSession(story);assert.equal(s.clues.length,0);
 while(!s.node.choices){if(s.node.id==='CB-S01')assert.equal(s.clues.length,0);s.apply('next');}
 assert.equal(s.node.id,'CB-S01-D1');assert.equal(s.node.speaker,'船家');assert.equal(s.clues.length,3);
 assert.ok(s.transcript.some(t=>t.speaker==='伤兵'&&t.text.includes('刘使君')));
 assert.ok(s.transcript.some(t=>t.speaker==='我'&&t.text.includes('交给谁')));
 for(const id of s.clues)assert.ok(story.clueTitles[id].length<20);
});
test('二十幕线索有实际说话人，百处问答均为角色原话而非第三人称任务描述',()=>{
 for(let i=1;i<=20;i++){
  const base=`CB-S${String(i).padStart(2,'0')}`,scene=story.nodes.find(n=>n.id===base),fact=story.nodes.find(n=>n.id===base+'-FACT');
  assert.equal(scene.clue,undefined);assert.ok(fact.clue);assert.ok(story.clues[fact.clue]);assert.notEqual(fact.speaker,'眼前所见');
  for(let j=1;j<=5;j++){const n=story.nodes.find(n=>n.id===base+'-D'+j);assert.equal(n.speaker,n.dialogue.listener);assert.doesNotMatch(n.text,/^(一名|有人|如何|是否|.*问：“)/);}
 }
});
test('仅引用线索可以整理事实；有原话时不得用线索补出原话未说的方案',async()=>{
 const signal=new AbortController().signal;
 await assert.rejects(polishDialogue('',[],signal,{respond:()=>{throw Error('不应调用');}}),/输入文字或引用线索/);
 const clues=['军医在左侧芦棚，尚未答应接收整船伤兵。'];
 assert.equal(await polishDialogue('',clues,signal,{respond:async({text})=>{assert.match(text,/只引用了线索/);assert.match(text,/不能补出行动/);return {text:'{"text":"听船家说，军医在左侧芦棚，还没有应下这一船人。"}'};}}),'听船家说，军医在左侧芦棚，还没有应下这一船人。');
 await polishDialogue('我先问清楚',clues,signal,{respond:async({text})=>{assert.match(text,/线索仅供理解/);assert.doesNotMatch(text,/玩家没有输入文字/);return {text:'{"text":"容我先问清楚。"}'};}});
});
