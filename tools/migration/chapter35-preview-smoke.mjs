import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync } from 'node:fs';
import { createStaticServer } from '../../GameStarter/web-demo/serve.mjs';
const server = createStaticServer(); await new Promise(ok => server.listen(0,'127.0.0.1',ok));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({channel:'chrome',headless:true});
const errors=[]; mkdirSync('outputs/chapter35',{recursive:true});
try {
 const context=await browser.newContext({viewport:{width:1440,height:900}}),p=await context.newPage();
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(origin+'/?chapter=chibi'); await p.locator('#spoken-line').waitFor();
 await p.keyboard.press('Space');
 const saved=await p.locator('#game-root').getAttribute('data-node');await p.reload();await p.locator('#spoken-line').waitFor();
 assert.equal(await p.locator('#game-root').getAttribute('data-node'),saved);
 await p.screenshot({path:'outputs/chapter35/chibi-desktop.png'});
 await p.setViewportSize({width:844,height:390});await p.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue('--game-viewport-height').trim()==='390px');await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));await p.screenshot({path:'outputs/chapter35/chibi-landscape.png'});
 const box=await p.locator('.dialogue-box').boundingBox();assert.ok(box.x>=0 && box.x+box.width<=844);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await p.setViewportSize({width:1440,height:900});
 const route=['admit','signal','authority','joint','confirm'];let choices=0;
 for(let step=0;step<35;step++){
   if(await p.locator('[data-phase=ending]').count())break;
   if(await p.locator('[data-narrative-choice]').count())await p.locator(`[data-narrative-choice="${route[choices++]}"]`).click();
   else await p.locator('[data-chibi=next]').click();
 }
 assert.equal(await p.locator('#game-root').getAttribute('data-node'),'CB-END-TOGETHER');
 assert.equal(await p.locator('a[href="/?chapter=yiling"]').count(),1);
 await p.goto(origin+'/?view=chapters');await p.locator('[data-map-node=chibi] a').waitFor();await p.locator('[data-map-node=jingzhou] a').waitFor();
 await p.screenshot({path:'outputs/chapter35/map.png'});
 await p.goto(origin+'/?chapter=jingzhou&playtest=reports');await p.locator('#spoken-line').waitFor();
 while(await p.locator('[data-jz=story-next]').count())await p.locator('[data-jz=story-next]').click();
 await p.locator('[data-jz=begin]').click();
 const story=JSON.parse(readFileSync('content/chapters/jingzhou/chapter-five.reports.json','utf8'));
 for(let i=0;i<6;i++){
   const id=await p.locator('#game-root').getAttribute('data-active-report');const r=story.reports.find(r=>r.id===id);
   assert.equal(await p.locator('.jz-review').count(),0);
   await p.locator(`[data-jz=judge][data-verdict="${r.truth?'true':'false'}"]`).click();
   await p.locator('[data-jz=confirm]').click();
 }
 if(await p.locator('[data-jz=settle]').count())await p.locator('[data-jz=settle]').click();
 for(let i=0;i<9;i++){
   if(await p.locator('[data-phase=ending]').count())break;
   if(await p.locator('[data-reply]').count())await p.locator('[data-reply]').first().click();
   else await p.locator('[data-jz=story-next]').click();
 }
 await p.locator('.jz-review summary').click();assert.equal(await p.locator('.jz-review article').count(),6);
 assert.equal(await p.locator('a[href*="luofengpo"]').count(),0);
 await p.screenshot({path:'outputs/chapter35/jingzhou-review.png'});
 await p.reload();await p.locator('.jz-review').waitFor();
 assert.deepEqual(errors,[]);console.log('Browser passed: chapter map, Chibi full route/reload/landscape, Jingzhou six reports/settlement/review/reload.');
}finally{await browser.close();await new Promise(ok=>server.close(ok));}
