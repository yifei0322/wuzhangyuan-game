import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createStaticServer} from '../GameStarter/web-demo/serve.mjs';
const out=resolve('outputs/chapter35-expanded');mkdirSync(out,{recursive:true});
const server=createStaticServer({root:resolve(process.env.GAME_BUILD||'GameStarter/web-demo/.build')});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({channel:'chrome',headless:true});const errors=[],checks=[];
const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});
await context.route('http://127.0.0.1:8787/**',r=>r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{configured:false}}));
await context.addInitScript(()=>localStorage.setItem('wuzhang-runtime-mode-v1','offline'));
const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));
async function walk(stop){return p.evaluate(stop=>{for(let i=0;i<700;i++){const node=document.querySelector('#game-root').dataset.node;if(node===stop||document.querySelector('[data-phase=ending]')||document.querySelector('[data-branch=reports]'))return node;const button=document.querySelector('[data-branch=next]');if(button){button.click();continue;}if(document.querySelector('[data-expression-fixed]:not(:disabled)')){document.querySelector('[data-expression-fixed]:not(:disabled)').click();continue;}throw Error('No action '+node);}throw Error('Loop');},stop);}

try{
 await p.goto(origin+'/?chapter=chibi');await p.locator('[data-branch=next]').waitFor();await p.screenshot({path:out+'/third-opening.png'});
 await walk('CB-S03');const before=await p.locator('#game-root').getAttribute('data-node');await p.reload();await p.locator('[data-branch=next]').waitFor();assert.equal(await p.locator('#game-root').getAttribute('data-node'),before);checks.push('第三章中途刷新恢复');
 await walk('CB-COUNCIL');await p.screenshot({path:out+'/third-council.png'});
 for(const viewport of [{width:1440,height:900},{width:844,height:390}]){await p.setViewportSize(viewport);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await p.locator('[data-expression-fixed]').first().scrollIntoViewIfNeeded();const bounds=await p.locator('[data-expression-fixed]').first().evaluateAll(els=>els.map(e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right};}));assert.ok(bounds.every(r=>r.top>=0&&r.bottom<=viewport.height&&r.left>=0&&r.right<=viewport.width),JSON.stringify(bounds));}
 await p.setViewportSize({width:1440,height:900});await walk();await p.locator('[data-phase=ending]').waitFor();checks.push('第三章完整流程抵达结局；桌面和窄屏选择可见');
 await p.goto(origin+'/?chapter=jingzhou');await p.locator('[data-branch=next]').waitFor();assert.equal(await walk(),'JZ-REPORTS');await p.locator('[data-branch=reports]').click();await p.locator('[data-jz=story-next]').waitFor();while(await p.locator('[data-jz=story-next]').count())await p.locator('[data-jz=story-next]').click();await p.locator('[data-jz=begin]').click();
 const reports=JSON.parse(readFileSync('content/chapters/jingzhou/chapter-five.reports.json')).reports;
 for(let i=0;i<6;i++){const id=await p.locator('#game-root').getAttribute('data-active-report');const truth=reports.find(r=>r.id===id).truth;await p.locator(`[data-jz=judge][data-id="${id}"][data-verdict="${truth}"]`).click();await p.locator('[data-jz=confirm]').click();}
 await p.getByText('返回第五章继续部署',{exact:true}).click();await p.locator('[data-branch=reports]').waitFor();await p.locator('[data-branch=reports]').click();assert.equal(await p.locator('#game-root').getAttribute('data-node'),'JZ-S09');await p.reload();await p.locator('[data-branch=next]').waitFor();assert.equal(await p.locator('#game-root').getAttribute('data-node'),'JZ-S09');
 await walk();await p.locator('[data-phase=ending]').waitFor();await p.screenshot({path:out+'/fifth-ending.png'});checks.push('第五章前八幕→真实六报界面→后八幕→结局，跨界面刷新恢复');
 const old=JSON.stringify({schemaVersion:1,chapterId:'chibi',contentVersion:'old',actions:[]});await p.evaluate(old=>localStorage.setItem('chibi-chapter-three-v1',old),old);await p.goto(origin+'/?chapter=chibi');await p.getByRole('status').waitFor();assert.equal(await p.evaluate(()=>localStorage.getItem('chibi-chapter-three-v1')),old);await p.locator('[data-branch=menu]').click();await p.locator('[data-branch=restart]').click();await p.locator('[data-branch=restart-confirm]').click();assert.ok(await p.evaluate(old=>Object.keys(localStorage).some(k=>k.startsWith('chibi-chapter-three-v1:backup:')&&localStorage.getItem(k)===old),old));checks.push('旧版进度不覆盖；确认重玩先备份');
 assert.deepEqual(errors,[]);writeFileSync(out+'/browser-checks.json',JSON.stringify({checks,errors},null,2));console.log(checks.join('\n'));
}finally{await browser.close();await new Promise(r=>server.close(r));}
