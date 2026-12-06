import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {resolve} from 'node:path';
import {createStaticServer} from '../GameStarter/web-demo/serve.mjs';
const out=resolve('outputs/chapter3-narrative-1202');fs.mkdirSync(out,{recursive:true});
const server=createStaticServer({root:resolve('GameStarter/web-demo/.build')});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin=`http://127.0.0.1:${server.address().port}`,browser=await chromium.launch({channel:'chrome',headless:true});
const p=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],checks=[];p.on('pageerror',e=>errors.push(e.message));let fail=false,prompt='';
await p.route('http://127.0.0.1:8787/**',async r=>{
 const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type'};
 if(r.request().method()==='OPTIONS')return r.fulfill({headers});
 if(!r.request().url().includes('/respond'))return r.fulfill({headers,json:{configured:true}});
 prompt=r.request().postDataJSON().text;if(fail)return r.abort('failed');
 return r.fulfill({headers,json:{text:JSON.stringify({text:'伤兵托我送信，请鲁肃看看能否接应，眼下还没有回话。'}),responseId:'polish-test'}});
});
try{
 await p.goto(origin+'/?chapter=chibi');await p.locator('[data-branch=next]').waitFor();
 const read=[];while(await p.locator('[data-branch=next]').count()){read.push(await p.locator('#spoken-line').innerText());await p.locator('[data-branch=next]').click();}
 await p.locator('#player-expression').waitFor();assert.ok(read.some(t=>t.includes('刘使君')));assert.ok(read.some(t=>t.includes('栅门边')));
 assert.equal(await p.locator('[data-expression-reference]').count(),0);assert.equal(await p.getByText('看看怎么说',{exact:true}).count(),0);
 const polish=p.locator('[data-action=polish-expression]'),speak=p.locator('[data-action=speak]'),draft=p.locator('#player-expression');assert.ok(await polish.isDisabled());assert.ok(await speak.isDisabled());
 await p.locator('[data-clue-picker]').click();await p.locator('[data-clue-detail=CB-LETTER-ORIGIN] summary').click();await p.locator('[data-action=insert-clue][data-clue=CB-LETTER-ORIGIN]').click();
 assert.equal(await draft.inputValue(),'');assert.ok(await polish.isEnabled());assert.ok(await speak.isDisabled());
 const before=await p.evaluate(()=>localStorage.getItem('chibi-chapter-three-v1'));
 await polish.click();await p.locator('[data-action=undo-polish]').waitFor();assert.match(prompt,/只引用了线索/);assert.equal(await draft.inputValue(),'伤兵托我送信，请鲁肃看看能否接应，眼下还没有回话。');assert.ok(await speak.isEnabled());assert.equal(await p.evaluate(()=>localStorage.getItem('chibi-chapter-three-v1')),before);
 await p.locator('[data-action=undo-polish]').click();assert.equal(await draft.inputValue(),'');assert.ok(await polish.isEnabled());
 await p.locator('[data-action=remove-clue]').click();assert.ok(await polish.isDisabled());await draft.fill('请容我先去问一声。');assert.ok(await polish.isEnabled());await p.locator('[data-action=clear-expression]').click();assert.ok(await polish.isDisabled());
 checks.push('无字无线索禁用；仅线索启用；润色只填草稿；撤销、删除引用、输入和清空状态一致');
 await p.locator('[data-clue-picker]').click();await p.locator('[data-clue-detail=CB-LANDING-CONTACTS] summary').click();await p.locator('[data-action=insert-clue][data-clue=CB-LANDING-CONTACTS]').click();fail=true;await polish.click();await p.getByText(/原话与引用已保留，未推进剧情/).waitFor();assert.equal(await draft.inputValue(),'');assert.equal(await p.locator('[data-action=remove-clue]').count(),1);assert.ok(await polish.isEnabled());assert.equal(await p.evaluate(()=>localStorage.getItem('chibi-chapter-three-v1')),before);
 await p.reload();await draft.waitFor();assert.ok(await polish.isEnabled());assert.equal(await draft.inputValue(),'');checks.push('线索润色失败不丢引用、不扣行动；刷新后仍可重试');
 await p.screenshot({path:out+'/first-conversation.png',fullPage:true});
 await p.setViewportSize({width:844,height:390});await polish.scrollIntoViewIfNeeded();await p.screenshot({path:out+'/compact.png',fullPage:true});
 assert.deepEqual(errors,[]);fs.writeFileSync(out+'/verification.json',JSON.stringify({checks,errors,realModel:false},null,2));console.log(checks.join('\n'));
}catch(e){await p.screenshot({path:out+'/failure.png',fullPage:true});throw e;}finally{await browser.close();await new Promise(r=>server.close(r));}
