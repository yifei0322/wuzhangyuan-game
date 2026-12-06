/** Authored, optional investigations. Outcome facts are granted only on arrival. */
export function addExploration(story) {
 const cb=story.chapterId==='chibi',p=cb?'CB':'JZ',hub=p+'-EXPLORE',council=p+'-COUNCIL';
 story.version=`${story.chapterId}-expanded-20261201-v2`;
 story.scoreLabels.investigations='追加查证次数';
 const find=id=>story.nodes.find(n=>n.id===id);
 const topics=cb?[
  ['joint','两营回札','接报军吏','两营各送来一张回札。一张写北岸旧埠，一张写新棚。船快到了，你准备怎样核清？','请两岸接收军吏对照原件，写明同一泊位后再复签。','两名军吏对照了时刻。旧埠的回札先前漏了作废标记；新回札写明新棚，由两岸分别签收。','两岸已复签同一接收地点的回札。','只通知本岸先停船，回札等下一班再核。','本岸停了船。对岸究竟在哪一处接收，仍须有人问清。','trust'],
  ['people','接收的人','军医','棚已经搭好，接收册上的照料者却有两人正在值守别处。你要我按册接人吗？','请军吏换来两名照料者，当面清点能接收的人数。','换班的军士到了棚下。军医逐人分了照护位置，把这一批可接收人数写给渡卒。','接收棚和照料者已到位，并核定这一批接收人数。','先让重伤者留在本岸，由我帮着照看。','重伤者暂留温暖处。对岸的缺人问题仍在，不能按原人数继续送。','care'],
  ['supply','归船的账','管粮军吏','去程船次都记了，返程有两趟没记。若按这张账放粮，明早本岸吃什么？','把返程耗时与本岸留粮一起重算，先落实轮换再发船。','归船时刻重新对齐，伙头也核过留粮。下一轮船与两岸口粮各有着落。','返程轮换和两岸留粮已核定，没有重复分配同一批粮。','先留下本岸下一餐的粮，缺的归船记录再查。','本岸下一餐保住了。后续船次仍算不准，暂时只能缩小转运规模。','stores'],
  ['quiet','雾里的回号','水手','今晚的灯号有人认得，可备用水道还没走过。若主道被雾遮住，你让我们往哪里退？','请小舟走一趟备用水道，两岸同时复核回号与折返处。','试舟从备用水道回来。两岸回号相合，船家指明了不能越过的浅滩和折返泊位。','备用水道已试行，两岸回号与折返位置已核实。','主道看不清就折返，不试备用水道。','船家记下停航约定。能避免冒进，却还没有支撑连续暗渡的备用路线。','proof'],
  ['shore','留岸的名字','留守军吏','人都记在这里，可下一班谁来接我？粮若调走，这张名单又能管什么？','请两营派接替者到场，按名单核过守夜口粮与照护人手。','接替者逐一认过人，伙头把留岸粮另放。交班双方在名单末尾留下姓名。','留岸名单、接替者、照护人手与守夜口粮已当面交接。','先由我留守，接替者和余粮再向营中申请。','军吏把眼前的伤者交给你。你能守住这一阵，长期安置还缺接替和余粮。','care'],
 ]:[
  ['breakout','山口实探','斥候','旧图画着一条山路，我只看到了入口。你要整队进去，还是先核它能不能通到出口？','先遣小队走通出口，核清接应位置与最迟通过时刻。','小队绕回带来沿途记号。山口另一侧有人接应，通行的时限也已核过。','山路出口、接应位置及通过时限已由小队实探确认。','只把入口守住，主队先在近处集结。','入口有人守着，队伍便于集中。出口仍未证实，不能把旧图当成全程畅通。','proof'],
  ['evacuate','担架接手','军医','前队愿意带伤者走，可谁到窄路接担架？只在图上画一条线，我不敢让他们上路。','让接应者到窄路交接，按最慢担架队核过行程与照料。','接应者带回伤者通过窄路的时刻。两段担架人手接上，饮水与包扎处也落实了。','担架慢速行程、窄路接应和伤民照护已落实。','先把急伤者安置在近处，等接应者回复。','眼前伤者有人照料。长路交接尚未办成，不能说已可整队送出。','care'],
  ['rendezvous','援军到哪了','传令军士','回札写的是肯出兵。我赶到驿亭时只见向导，还没见队伍。要继续等吗？','派人核实援军在途位置，约定到亭时限与逾时撤路。','斥候追上在途援军，带回领兵者的回札。双方约好到亭时限，迟到则按备用路接后队。','援军在途位置、会兵时限与逾时撤路已确认。','不再等回札，先按现有人手准备撤离。','本营开始收拢。没有把待到援军算成人手，但合军会兵尚不具备条件。','stores'],
  ['disperse','散队如何认人','队正','分开容易。到了下一处，别队认不出我们，名单又在主帐，失散的人找谁？','让各队交换识别记号与名单，核实会合点的接收者。','各队派人当面认过接收者。副册随队带走，迟归者也知道去哪里报到。','分队记号、随队副册与会合点接收者已互相核验。','各队先保存自己的名册，能走的先走。','本队名字留住了。跨队接收仍可能出错，主帐不能把散去都写成抵达。','care'],
 ];
 const speaker=cb?'鲁肃':'关羽';
 // A finite preparation window makes investigation priorities matter. No repeat farming.
 const last=find(`${p}-S${cb?'20':'16'}-D5-AFTER`);last.next=hub;
 story.nodes.push({id:hub,speaker,text:cb?'离船队改调还有一段工夫，来得及再查三处。回札、接收棚、归船、暗渡水道、留岸的人，你先去哪里？办过的就别再跑了。准备妥当便回来定部署。':'天亮前还来得及派人查三处：山口、担架接应、援军和分队会合点。不要都压在一句“应该没事”上。查哪几处，你来定；也可现在发令。',scene:'出发前的查证',place:cb?'临江议事处':'关羽军帐',dialogue:{listener:speaker},choices:[]});
 const choices=find(hub).choices;
 for(const [id,title,npc,question,yes,yesReply,fact,no,noReply,score]of topics){
  const base=`${p}-INV-${id}`,clue=`${p}-FACT-${id}`;story.clues[clue]=fact;
  choices.push({id:'inspect-'+id,text:`我想再去查清${title}。`,next:base,effects:{investigations:1},ceiling:{investigations:3},excludesVisited:[base],reason:'本处已查过，或三次查证已用完'});
  story.nodes.push({id:base,speaker:npc,text:question,scene:title,place:cb?'渡口查证':'撤路查证',dialogue:{listener:npc},choices:[{id:'verify',text:yes,next:base+'-VERIFIED',effects:{[score]:4}},{id:'defer',text:no,next:base+'-DEFERRED',effects:{[score]:2}}]},
   {id:base+'-VERIFIED',speaker:'眼前所见',text:yesReply,clue,next:hub,scene:title},
   {id:base+'-DEFERRED',speaker:'眼前所见',text:noReply,next:hub,scene:title});
  find(`${p}-RESOLVE-${id}`).routes[0].requires=[clue];
  for(const suffix of ['ready','short'])find(`${p}-END-${id}-${suffix}`).requiredClues=[clue];
  if(cb){
   choices.push({id:'recheck-'+id,text:`回到${npc}那里，把${title}尚未核实的事办完。`,next:base+'-RECHECK',requiresVisited:[base+'-DEFERRED'],excludesVisited:[base+'-VERIFIED'],reason:'先到此处调查；已核实后无需再办'});
   story.nodes.push({id:base+'-RECHECK',speaker:npc,text:question,scene:title,place:'渡口查证',dialogue:{listener:npc},choices:[{id:'verify',text:yes,next:base+'-VERIFIED',effects:{[score]:4}},{id:'return',text:'这件事暂不落实，我先回去核对其他准备。',next:hub}]});
  }
 }
 choices.push({id:'finish',text:'按已经办妥的事定最后部署，不再追加查证。',next:council});
 if(cb){
  find(council).choices.push({id:'investigate',text:'先不发令，我回去查清尚缺的准备。',next:hub});
  find(hub).text='离船队改调还有一段工夫，最多能新查三处：两营回札找接报军吏，接收人手找军医，归船的账找管粮军吏，水道回号问水手，留岸交班问留守军吏。已经去过却没办完的，可回去接着办。你先找谁？';
  find(council).text='发令前，再核一遍已经办妥的事。准备还缺哪一项，可以回去找经手的人；若决定现在出发，就按眼前的人手和凭据办。';
 }
 const oldStart=story.start;story.start=p+'-ARRIVAL';
 story.nodes.unshift({id:story.start,speaker:'眼前所见',scene:cb?'建安十三年 · 公元208年':'建安二十四年 · 公元219年',text:cb?'街亭的山路从眼前退去，江声渐近。这一次回到公元208年，赤壁大战前。这里的人还不知道后来荆州与夷陵的结局。我带着记忆来到渡口，能交出的凭据却得在这里重新取得。':'夷陵的火光散去，眼前是公元219年的荆州。时间回到了夷陵之战以前：关羽的军队正在失去退路。上一段经历留在记忆里；这一次谁在等援、哪里能走，必须重新问清。',next:oldStart});
 for(const n of story.nodes.filter(n=>n.ending))n.text+=cb?' 舆图上的下一段经历是公元222年的夷陵。那里是另一场危局，本次准备与凭据不会凭空带到十四年后。':' 这一段归路至此结束。未核实的下落仍记作未知，不以离队或失联代替死亡。';
 return story;
}
