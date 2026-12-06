import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
const out=resolve('outputs/chapter35-expanded');mkdirSync(out,{recursive:true});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let body='',md='# 第三、五章扩写稿 · 2026-11-30\n\n开发分支：`codex/chapter-3-5-1129`。本地可玩草稿，未合并主分支、未发布。\n\n';
for(const [dir,file,title] of [['chibi','chapter-chibi','第三章 · 赤壁：渡江书'],['jingzhou','chapter-five','第五章 · 荆州']]){
 const s=JSON.parse(readFileSync(`content/chapters/${dir}/${file}.story.json`));const choices=s.nodes.filter(n=>n.choices),ends=s.nodes.filter(n=>n.ending),scenes=s.nodes.filter(n=>n.clue);
 const stats=`${s.nodes.length} 个节点 · ${choices.length} 个选择节点（${choices.reduce((a,n)=>a+n.choices.length,0)} 个选项）· ${ends.length} 个结局 · ${Object.keys(s.clues).length} 条线索`;
 body+=`<section id="${dir}"><h2>${title}</h2><p class="stats">${stats}</p><p>${esc(s.premise)}</p><p><a href="http://127.0.0.1:8913/?chapter=${dir}">进入本地试玩 →</a></p>`;
 md+=`## ${title}\n\n${stats}\n\n${s.premise}\n\n`;
 for(const opening of scenes){
  body+=`<details class="scene"><summary>${esc(opening.scene)} · ${esc(opening.place)}</summary><p>${esc(opening.text)}</p><p class="clue">线索：${esc(s.clues[opening.clue])}</p>`;
  md+=`### ${opening.scene} · ${opening.place}\n\n${opening.text}\n\n线索：${s.clues[opening.clue]}\n\n`;
  for(const n of choices.filter(n=>n.scene===opening.scene)){
   body+=`<article><h3>${esc(n.text)}</h3>`;md+=`**${n.text}**\n\n`;
   for(const c of n.choices){const response=s.nodes.find(n=>n.id===c.next);const effect=Object.entries(c.effects??{}).map(([k,v])=>`${s.scoreLabels[k]} +${v}`).join('；');body+=`<p><b>${esc(c.text)}</b><br>${esc(response.text)}<small>判定影响：${esc(effect)}</small></p>`;md+=`- ${c.text}\n  - 回应：${response.text}\n  - 判定影响：${effect}\n`;}
   const after=s.nodes.find(x=>x.id===n.id+'-AFTER');body+=`<p class="muted">承接：${esc(after.text)}</p></article>`;md+=`\n承接：${after.text}\n\n`;
  }
  body+='</details>';
  if(dir==='jingzhou'&&opening.id==='JZ-S08'){body+='<p class="clue">这里进入现有六份军报：每人最多追问三次，最多暂缓两人。完成六份判断后继续第九幕；正确条数参与最终结局判定。</p>';md+='此处进入现有六报问讯，完成后继续第九幕。\n\n';}
 }
 body+='<h3>最后部署与结局</h3><table><thead><tr><th>方案</th><th>结局</th><th>门槛</th><th>发生了什么</th></tr></thead><tbody>';md+='### 最后部署与结局\n\n|方案|结局|门槛|结果|\n|---|---|---|---|\n';
 for(const n of ends){const rules=Object.entries(n.requirements).map(([k,v])=>`${k==='judged'?'六报正确数':s.scoreLabels[k]} ≥ ${v}`).join('，');const gate=n.success?'全部满足：'+rules:'上述对应方案门槛至少一项不足';body+=`<tr><td>${esc(n.plan)}</td><td>${esc(n.speaker)}</td><td>${esc(gate)}</td><td>${esc(n.text)}</td></tr>`;md+=`|${n.plan}|${n.speaker}|${gate}|${n.text}|\n`;}
 body+='</tbody></table></section>';md+='\n';
}
const intro='节点数包含场景、选择、不同回应、承接、结算跳转与结局；不是一轮游玩会看到的全部页面。多数局部选择分开回应后汇合，但持续累积核验、照护、协同、筹运四项准备，决定最后部署能否成功。关键对话现已复用第一章的线索引用与文字输入：引用已获线索，再输入回应并确认说出。AI只理解当前安排，具体分支和结局条件仍由本地规则执行；原选项折叠为表达参考。未配置AI时可采用参考说法，仍须引用并确认。第五章六报保留原问讯机制。';
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>第三、五章扩写稿</title><style>body{margin:0;background:#f6f3ec;color:#252d28;font:17px/1.85 system-ui}main{max-width:1120px;margin:auto;padding:44px 28px}h1,h2,h3{line-height:1.5}h2{margin-top:70px;border-bottom:2px solid #68765c;padding-bottom:12px}a{color:#3c684b}nav{display:flex;gap:28px}.stats{font-weight:700;color:#4c654e}details{background:white;margin:14px 0;border:1px solid #d8dace;padding:16px 22px}summary{cursor:pointer;font-weight:700}article{border-top:1px solid #e7e7e0;padding-top:12px;margin-top:24px}small{display:block;color:#667260}.clue{background:#e9eedf;padding:12px 18px}.muted{color:#626a63}table{width:100%;border-collapse:collapse;font-size:15px}td,th{border:1px solid #d5d9cc;padding:12px;vertical-align:top;text-align:left}td:first-child{min-width:65px}th{background:#e8eddc}@media(max-width:650px){main{padding:24px 14px}table{display:block;overflow:auto}}@media print{details{break-inside:avoid}nav{display:none}}</style><main><h1>第三、五章扩写稿</h1><p>2026-11-30 · 本地可玩草稿 · 分支 codex/chapter-3-5-1129</p><nav><a href="#chibi">第三章</a><a href="#jingzhou">第五章</a></nav><p>${intro}</p><p>第三章：20 幕，100 次沿途选择与 5 种最终方案；第五章：16 幕，80 次沿途选择、六报问讯与 4 种最终方案。每种最终方案有准备充分与准备不足两种后果。剧情为新写的虚构草稿，仍需作者审稿、节奏与难度试玩，以及人物、场景美术补齐。当前复用原版场景素材。</p><p>旧版第三章存档不强行迁移。进入后若提示版本更新，点击“重玩本章”，确认后先备份旧记录再开始。第五章原六报进度在启动新一轮前备份。试玩链接需本地服务运行。</p>${body}</main></html>`;
writeFileSync(out+'/第三五章扩写稿-1130.html',html);writeFileSync(out+'/第三五章扩写稿-1130.md',md+'\n## 计数与实现口径\n\n'+intro+'\n');
console.log(out);
