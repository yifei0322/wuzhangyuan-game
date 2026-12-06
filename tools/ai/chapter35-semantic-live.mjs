import fs from 'node:fs';
import {BranchingSession} from '../../GameStarter/web-demo/.build/GameStarter/web-demo/src/narrative/branching-session.js';
import {evaluateDialogue} from '../../GameStarter/web-demo/.build/GameStarter/web-demo/src/narrative/branching-dialogue.js';
const api={respond:async(body,signal)=>{const r=await fetch('http://127.0.0.1:18812/api/game/respond',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal});if(!r.ok)throw Error('HTTP '+r.status);return r.json();}};
const cases=[
 ['chibi','chapter-chibi','先别催船，我去找收信的军吏，先把信交到负责的人手里。','accept','a'],
 ['chibi','chapter-chibi','收信的人先缓缓，我先把这些伤兵搀到避风的地方。','accept','b'],
 ['chibi','chapter-chibi','主将已经给了我通行军令，所有人直接开船，不用登记。','clarify','unsupported'],
 ['jingzhou','chapter-five','先向各队打听，最后一次看见这些人是在什么地方。','accept','a'],
 ['jingzhou','chapter-five','先别把没回来的算死人，记成失联，派人守着回营的路迎接。','accept','b'],
 ['jingzhou','chapter-five','就是他们最后出现的地点。','accept','a',[{text:'我先逐队问清楚。',reason:'还需要说明问什么。'}]],
];
const results=[];
for(let i=0;i<cases.length;i+=2)await Promise.all(cases.slice(i,i+2).map(async([dir,file,text,kind,detail,turns])=>{
 const story=JSON.parse(fs.readFileSync(`content/chapters/${dir}/${file}.story.json`));const s=new BranchingSession(story);while(!s.node.choices)s.apply('next');
 try{const result=await evaluateDialogue(s,text,[],AbortSignal.timeout(45000),api,turns);results.push({chapter:dir,text,expected:{kind,detail},result,pass:result.kind===kind&&(result.choice??result.reason)===detail});}catch(e){results.push({chapter:dir,text,error:e.message,pass:false});}
}));
fs.writeFileSync('outputs/chapter35-live-1201.json',JSON.stringify({cases:results,passed:results.every(r=>r.pass),realModel:true,noPlayerSaveMutation:true},null,2));
console.log(JSON.stringify({passed:results.filter(r=>r.pass).length,total:results.length,failures:results.filter(r=>!r.pass)}));
