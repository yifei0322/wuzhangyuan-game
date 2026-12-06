import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {resolve} from 'node:path';
import {createStaticServer} from '../GameStarter/web-demo/serve.mjs';
import {BranchingSession} from '../GameStarter/web-demo/.build/GameStarter/web-demo/src/narrative/branching-session.js';
const out=resolve('outputs/chapter3-playability-1202');fs.mkdirSync(out,{recursive:true});
const story=JSON.parse(fs.readFileSync('content/chapters/chibi/chapter-chibi.story.json'));
const s=new BranchingSession(story);while(s.node.id!=='CB-EXPLORE')s.apply(s.node.choices?.[0].id??'next');
s.apply('inspect-people');s.apply('defer');s.apply('next');s.apply('finish');
const server=createStaticServer({root:resolve('GameStarter/web-demo/.build')});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin=`http://127.0.0.1:${server.address().port}`,browser=await chromium.launch({channel:'chrome',headless:true});
const p=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],checks=[];p.on('pageerror',e=>errors.push(e.message));let mode='clarify',lastPrompt='';
await p.route('http://127.0.0.1:8787/**',async r=>{
 if(!r.request().url().includes('/respond'))return r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{configured:true}});
 if(r.request().method()==='OPTIONS')return r.fulfill({headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type'}});
 lastPrompt=r.request().postDataJSON().text;
 if(mode==='network')return r.abort('failed');
 const text=mode==='clarify'?'{"kind":"clarify","reason":"unclear","missing":"action"}':mode==='malformed'?'invalid':'{"kind":"accept","choice":"verify"}';
 return r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{text,responseId:'test'}});
});
const key='chibi-chapter-three-v1';
const choose=async id=>{if(!await p.locator(`[data-expression-reference="${id}"]`).count()){await p.evaluate(()=>localStorage.setItem('wuzhang-runtime-mode-v1','offline'));await p.reload();await p.locator('#player-expression').waitFor();}await p.locator(`[data-expression-reference="${id}"]`).click();await p.locator('[data-action=speak]').click();};
try{
 await p.goto(origin+'/?chapter=chibi');await p.locator('[data-branch=next]').waitFor();while(await p.locator('[data-branch=next]').count())await p.locator('[data-branch=next]').click();
 await p.locator('#player-expression').waitFor();assert.equal(await p.locator('[data-expression-reference]').count(),0);checks.push('正常对话沿用自由输入，不常驻答案提示');
 await p.evaluate(({key,save})=>localStorage.setItem(key,JSON.stringify(save)),{key,save:s.snapshot()});await p.reload();await p.locator('#player-expression').waitFor();
 await choose('investigate');await choose('recheck-people');await p.locator('#player-expression').waitFor();
 await p.evaluate(()=>localStorage.setItem('wuzhang-runtime-mode-v1','ai'));await p.reload();await p.locator('#player-expression').waitFor();const before=await p.evaluate(key=>localStorage.getItem(key),key);
 await p.locator('#player-expression').fill('我想找军医');await p.locator('[data-action=speak]').click();await p.getByText('人选已经说清。准备请他查什么、做什么？补这一项即可。',{exact:true}).waitFor();
 assert.equal(await p.evaluate(key=>localStorage.getItem(key),key),before);await p.reload();await p.locator('#player-expression').waitFor();assert.equal(await p.locator('#player-expression').inputValue(),'我想找军医');
 for(const failure of ['network','malformed']){mode=failure;await p.locator('#player-expression').fill('请他核对接收人数');await p.locator('[data-action=speak]').click();await p.getByText(/原话与引用已保留，未推进剧情/).waitFor();assert.equal(await p.evaluate(key=>localStorage.getItem(key),key),before);assert.equal(await p.locator('#player-expression').inputValue(),'请他核对接收人数');}
 checks.push('缺项追问、断网、识别格式错误均不扣调查次数，不推进剧情，刷新保留原话');
 mode='accept';await p.locator('[data-action=speak]').click();await p.locator('[data-branch=next]').waitFor();assert.ok(lastPrompt.includes('我想找军医'));assert.equal(await p.locator('#game-root').getAttribute('data-node'),'CB-INV-people-VERIFIED');
 await p.locator('[data-branch=next]').click();assert.equal(await p.locator('[data-expression-reference=recheck-people]').count(),0);assert.equal(await p.locator('[data-expression-reference=inspect-people]').count(),0);
 const saved=JSON.parse(await p.evaluate(key=>localStorage.getItem(key),key)),replay=new BranchingSession(story,saved);assert.equal(replay.scores.investigations,1);assert.ok(replay.clues.includes('CB-FACT-people'));
 checks.push('最后部署可返回调查，暂缓事项补办后取得真实线索，不能重复领取');
 await p.screenshot({path:out+'/investigations.png',fullPage:true});
 await p.setViewportSize({width:844,height:390});await choose('finish');await p.locator('[data-expression-reference=investigate]').waitFor({state:'visible'});await p.screenshot({path:out+'/narrow-council.png',fullPage:true});checks.push('窄屏能滚动点击部署与返回调查');
 assert.deepEqual(errors,[]);console.log(JSON.stringify({checks,errors},null,2));fs.writeFileSync(out+'/verification.json',JSON.stringify({checks,errors},null,2));
}catch(e){await p.screenshot({path:out+'/failure.png',fullPage:true});throw e;}finally{await browser.close();await new Promise(r=>server.close(r));}
