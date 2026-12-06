import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createStaticServer} from '../GameStarter/web-demo/serve.mjs';
const out=resolve('outputs/chapter35-expression');mkdirSync(out,{recursive:true});
const server=createStaticServer({root:resolve('GameStarter/web-demo/.build')});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin=`http://127.0.0.1:${server.address().port}`,browser=await chromium.launch({channel:'chrome',headless:true});
const errors=[],checks=[];
try{
 for(const chapter of ['chibi','jingzhou']){
  const c=await browser.newContext({viewport:{width:1440,height:900}});let mode='accept',calls=0;
  await c.route('http://127.0.0.1:8787/health',r=>r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{configured:true}}));
  await c.route('**/api/game/respond',async r=>{calls++;if(mode==='wait'){await new Promise(resolve=>setTimeout(resolve,600));}if(mode==='error')return r.fulfill({status:502,headers:{'Access-Control-Allow-Origin':'*'},json:{error:'测试连接失败'}});return r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{text:JSON.stringify(mode==='polish'?{text:'请先核实回令，再安排此事。'}:mode==='clarify'?{kind:'clarify',reason:'conflict'}:{kind:'accept',choice:'a'})}});});
  const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin+'/?chapter='+chapter);await p.locator('[data-branch=next]').click();await p.locator('#player-expression').waitFor();
  assert.equal(await p.locator('[data-narrative-choice]').count(),0);
  const first=await p.locator('#game-root').getAttribute('data-node');
  await p.locator('#player-expression').fill('先把这件事核实清楚，再作安排。');await p.locator('[data-action=speak]').click();assert.equal(calls,0);assert.match(await p.locator('.expression-status').innerText(),/引用/);
  await p.locator('[data-clue-picker]').click();await p.locator('.dialogue-clues summary').first().click();await p.locator('[data-action=insert-clue]').first().click();await p.locator('[data-clue-close]').click();assert.equal(await p.locator('.clue-reference').count(),1);
  await p.reload();await p.locator('#player-expression').waitFor();assert.equal(await p.locator('#player-expression').inputValue(),'先把这件事核实清楚，再作安排。');assert.equal(await p.locator('.clue-reference').count(),1);
  await p.screenshot({path:out+'/'+chapter+'-expression.png'});
  await p.locator('[data-branch=saves]').click();await p.locator('[data-store-slot="1"]').click();await p.locator('[data-action=close-modal]').click();
  mode='error';await p.locator('[data-action=speak]').click();await p.getByText(/测试连接失败.*原话/).waitFor();assert.equal(await p.locator('#game-root').getAttribute('data-node'),first);
  mode='wait';await p.locator('[data-action=speak]').click();await p.locator('[data-action=cancel-speech]').click();await p.waitForTimeout(700);assert.equal(await p.locator('#game-root').getAttribute('data-node'),first);
  mode='clarify';await p.locator('[data-action=speak]').click();await p.getByText(/互相冲突/).waitFor();assert.equal(await p.locator('#game-root').getAttribute('data-node'),first);
  mode='polish';await p.locator('[data-action=polish-expression]').click();await p.locator('[data-action=undo-polish]').waitFor();assert.equal(await p.locator('#player-expression').inputValue(),'请先核实回令，再安排此事。');await p.locator('[data-action=undo-polish]').click();assert.equal(await p.locator('#player-expression').inputValue(),'先把这件事核实清楚，再作安排。');
  mode='accept';await p.locator('[data-action=speak]').click();await p.locator('[data-branch=next]').waitFor();assert.notEqual(await p.locator('#game-root').getAttribute('data-node'),first);
  await p.locator('[data-branch=records]').click();assert.ok((await p.locator('.dialogue-stream').innerText()).includes('先把这件事核实清楚，再作安排。'));await p.locator('[data-action=close-modal]').click();
  await p.locator('[data-branch=saves]').click();await p.locator('[data-load-slot="1"]').click();await p.locator('#player-expression').waitFor();assert.equal(await p.locator('#game-root').getAttribute('data-node'),first);assert.equal(await p.locator('#player-expression').inputValue(),'先把这件事核实清楚，再作安排。');
  await p.setViewportSize({width:844,height:390});await p.waitForTimeout(120);await p.screenshot({path:out+'/'+chapter+'-compact.png'});
  const layout=await p.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,button:document.querySelector('[data-action=speak]').getBoundingClientRect().toJSON(),input:document.querySelector('#player-expression').getBoundingClientRect().toJSON()}));assert.equal(layout.overflow,false);assert.ok(layout.button.bottom<=390&&layout.button.top>=0,JSON.stringify(layout));
  await p.setViewportSize({width:1440,height:900});
  await p.evaluate(()=>{for(let i=0;i<500;i++){if(document.querySelector('[data-phase=ending],[data-branch=reports]'))return;const next=document.querySelector('[data-branch=next]');if(next){next.click();continue;}document.querySelector('[data-expression-reference]').click();const refs=[...document.querySelectorAll('[data-action=insert-clue]')];refs.at(-1).click();document.querySelector('[data-action=speak]').click();}throw Error('Loop');});
  assert.ok(await p.locator('[data-phase=ending],[data-branch=reports]').count());checks.push(chapter+': shared composer, references, draft restore, error/cancel/clarification, polish undo, manual save/load, transcript, compact layout, full reference traversal');await c.close();
 }
 assert.deepEqual(errors,[]);writeFileSync(out+'/checks.json',JSON.stringify({checks,errors,provider:'mocked; no live provider claim'},null,2));console.log(checks.join('\n'));
}finally{await browser.close();await new Promise(r=>server.close(r));}
