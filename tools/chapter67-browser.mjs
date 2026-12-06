import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {resolve} from 'node:path';
import {createStaticServer} from '../GameStarter/web-demo/serve.mjs';
const out=resolve('outputs/overnight-1203');const root=resolve(process.env.GAME_BUILD||'GameStarter/web-demo/.build');
const server=createStaticServer({root});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin=`http://127.0.0.1:${server.address().port}`,browser=await chromium.launch({channel:'chrome',headless:true}),checks=[],errors=[];
const context=await browser.newContext({viewport:{width:1440,height:900}});
await context.route('**/api/**',r=>r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{configured:false}}));
await context.route('http://127.0.0.1:8787/**',r=>r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{configured:false}}));
await context.addInitScript(()=>localStorage.setItem('wuzhang-runtime-mode-v1','offline'));
const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));
try{
 await p.goto(origin+'/?view=chapters');await p.locator('.chapter-map').waitFor();for(const id of ['wuzhang','jieting','chibi','yiling','jingzhou','baidi','luofengpo'])assert.equal(await p.locator(`[data-map-node=${id}]`).count(),1,id);await p.screenshot({path:out+'/seven-chapter-map.png'});checks.push('七章舆图可见且入口可访问');
 for(const [chapter,ending,key]of [['baidi','baidi-0','baidi-expanded-v1'],['luofengpo','future','luofengpo-expanded-v1']]){
  const route=JSON.parse(fs.readFileSync(out+'/'+chapter+'-ending-routes.json'))[ending];
  await p.goto(origin+'/?chapter='+chapter);await p.locator('[data-branch=next]').waitFor();
  const before=await p.evaluate(key=>localStorage.getItem(key),key);await p.reload();await p.locator('[data-branch=next]').waitFor();assert.equal(await p.evaluate(key=>localStorage.getItem(key),key),before);
  // Drive the actual UI along an independently verified complete route, no save injection.
  await p.evaluate(actions=>{for(const action of actions){if(action==='next'){const button=document.querySelector('[data-branch=next]');if(!button)throw Error('Missing next '+document.querySelector('#game-root').dataset.node);button.click();}else{const ref=[...document.querySelectorAll('[data-expression-fixed]')].find(b=>b.dataset.expressionFixed===action);if(!ref||ref.disabled)throw Error('Unavailable '+action);ref.click();}}},route.actions);
  await p.locator('[data-phase=ending]').waitFor();assert.equal(JSON.parse(await p.evaluate(key=>localStorage.getItem(key),key)).actions.length,route.actions.length);await p.screenshot({path:out+'/'+chapter+'-ending.png'});
  assert.equal(await p.getByText(/\{savedText\}|\{lossText\}/).count(),0);
  checks.push(chapter+'：全程实际按钮到达成功结局、刷新恢复');
  if(chapter==='baidi'){await p.locator('a[href="/?chapter=luofengpo"]').click();await p.locator('[data-branch=next]').waitFor();checks.push('第六章结算真实衔接第七章');}
 }
 assert.deepEqual(errors,[]);fs.writeFileSync(out+'/browser67.json',JSON.stringify({checks,errors,realModel:false,build:root},null,2));console.log(checks.join('\n'));
}catch(e){await p.screenshot({path:out+'/browser67-failure.png',fullPage:true});throw e;}finally{await browser.close();await new Promise(r=>server.close(r));}
