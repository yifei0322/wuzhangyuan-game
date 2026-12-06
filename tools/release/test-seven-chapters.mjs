import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {resolve} from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
import {verifyChapterFour} from './chapter-four-check.mjs';
const folder=resolve(process.argv[2]),out=resolve('outputs/seven-chapter-package-1203');fs.mkdirSync(out,{recursive:true});
const arch=process.arch==='arm64'?'arm64':'x64';
const extract=spawnSync('tar',['-xzf',resolve(folder,`runtime/node-v24.22.3-darwin-${arch}.tar.gz`),'-C',out]);assert.equal(extract.status,0);
const runtime=resolve(out,`node-v24.22.3-darwin-${arch}/bin/node`);fs.chmodSync(runtime,0o755);
assert.match(spawnSync(runtime,['--version'],{encoding:'utf8'}).stdout,/v24\.22\.3/);
const port=18813,origin=`http://127.0.0.1:${port}`,report={checks:[],errors:[],missing:[],platform:process.platform,arch,realModelCalled:false};
const child=spawn(runtime,[resolve(folder,'launch.mjs')],{env:{...process.env,WUZHANG_TEST_PORT:String(port),WUZHANG_TEST_DATA:resolve(out,'isolated-data'),WUZHANG_NO_OPEN:'1'},stdio:['ignore','pipe','pipe']});
let log='';child.stdout.on('data',b=>log+=b);child.stderr.on('data',b=>log+=b);
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 let healthy=false;for(let i=0;i<80;i++){if(child.exitCode!==null)throw Error(log);try{const r=await fetch(origin+'/health');if(r.ok){assert.equal((await r.json()).configured,false);healthy=true;break;}}catch{}await new Promise(r=>setTimeout(r,100));}assert.ok(healthy,'packaged launcher health');report.checks.push('包内Mac运行时启动成功，隔离配置无密钥');
 const context=await browser.newContext({viewport:{width:1440,height:900}});
 // Redirect the package's fixed API origin to this test instance; never touch the player's running game.
 await context.route('http://127.0.0.1:18812/**',async route=>{const u=new URL(route.request().url());const response=await route.fetch({url:origin+u.pathname+u.search});await route.fulfill({response});});
 const p=await context.newPage();p.on('pageerror',e=>report.errors.push(e.message));p.on('response',r=>{if(r.status()===404&&!r.url().includes('/api/yiling-rescue/'))report.missing.push(r.url());});
 await p.goto(origin+'/?view=chapters');await p.locator('.chapter-map').waitFor();
 for(const id of ['wuzhang','jieting','chibi','yiling','jingzhou','baidi','luofengpo'])assert.equal(await p.locator(`[data-map-node=${id}] a,[data-map-node=${id}] button`).count(),1,id);
 assert.equal(await p.locator('[data-map-node=luofengpo]').count(),1);report.checks.push('舆图完整开放第1—7章');await p.screenshot({path:out+'/chapters.png'});
 await p.goto(origin+'/?chapter=jieting');await p.locator('.game-hud').waitFor();report.checks.push('第二章入口载入');
 await p.goto(origin+'/?chapter=chibi');await p.locator('[data-branch=next]').waitFor();while(await p.locator('[data-branch=next]').count())await p.locator('[data-branch=next]').click();await p.locator('#player-expression').waitFor();
 if(!await p.locator('[data-expression-reference]:not(:disabled)').first().isVisible())await p.locator('.expression-help summary').last().click();await p.locator('[data-expression-reference]:not(:disabled)').first().click();await p.locator('[data-action=speak]').click();await p.locator('[data-branch=next]').waitFor();const node=await p.locator('#game-root').getAttribute('data-node');await p.reload();await p.locator('[data-branch=next]').waitFor();assert.equal(await p.locator('#game-root').getAttribute('data-node'),node);report.checks.push('包内第三章无AI确认、引用可选、刷新恢复');
 const four=await verifyChapterFour(p,origin);report.checks.push('包内第四章八路军图、首轮及刷新恢复');
 const post=async(path,body)=>{const r=await p.request.post(origin+'/api/yiling-command/'+path,{data:body});assert.ok(r.ok(),await r.text());return (await r.json()).session;};
 let s=await post('session',{scenarioId:four.id});while(!s.ended)s=await post('round',{scenarioId:s.scenarioId,expectedRevision:s.revision,requestId:crypto.randomUUID(),trigger:'endRound'});assert.equal(s.round,8);
 await p.reload();const frame=p.frameLocator('iframe');await frame.locator('#round-report[open]').waitFor();await p.keyboard.press('Escape');await frame.locator('[data-ending-onward]').click();await p.waitForURL('**/?chapter=jingzhou');await p.locator('[data-branch=next]').waitFor();report.checks.push('第四章8轮真实结算→第五章，无需手改存档');
 await p.screenshot({path:out+'/fifth-arrival.png'});
 for(const chapter of ['baidi','luofengpo']){await p.goto(origin+'/?chapter='+chapter);await p.locator('[data-branch=next]').waitFor();while(await p.locator('[data-branch=next]').count())await p.locator('[data-branch=next]').click();await p.locator('#player-expression').waitFor();report.checks.push('包内'+chapter+'加载至交涉，图片与线索入口正常');}
 const profile=await(await p.request.get(origin+'/release-profile.json')).json();assert.deepEqual(profile.chapters,['wuzhang','jieting','chibi','yiling','jingzhou','baidi','luofengpo']);
 assert.deepEqual(report.errors,[]);assert.deepEqual(report.missing,[]);report.passed=true;
}catch(e){report.failure=String(e.stack);throw e;}finally{await browser.close();child.kill('SIGTERM');await new Promise(r=>{if(child.exitCode!==null)return r();child.once('exit',r);setTimeout(r,5000)});fs.writeFileSync(out+'/verification.json',JSON.stringify(report,null,2));}
console.log(JSON.stringify(report,null,2));
