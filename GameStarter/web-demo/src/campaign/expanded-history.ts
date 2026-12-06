import { collectCampaign } from './collect';
import { campaignEvidence, validateCampaign, type CampaignSnapshot } from './results';
import type { Story } from '../narrative/branching-session';
/** Freeze verified earlier outcomes for this run; replay never invents later knowledge. */
export async function prepareExpandedHistory(story: Story, key: string, store: Storage = localStorage) {
 if(story.chapterId !== 'luofengpo') return;
 const saved = store.getItem(key+':history');
 const history: CampaignSnapshot = saved ? JSON.parse(saved) : await collectCampaign(store);
 validateCampaign(history);
 if(!saved){const raw=JSON.stringify(history);store.setItem(key+':history',raw);if(store.getItem(key+':history')!==raw)throw Error('此前经历未能保存，请重试');}
 const evidence=campaignEvidence(history);
 const fields:Record<string,string>={
  lossText:evidence.lossText,
  savedText:evidence.saved.length?evidence.saved.slice(0,3).join(''):'我手中没有可以核验的此前生还结果，不能把别人的归来算作自己的功劳。但眼前伤棚的人还活着，接应可以继续去落实。',
  lossReflection:'我只能说已确认的损失，不能把未通关、未明或无记录的人当作死者，更不能把所有后果算在庞统一人头上。',
  savedReflection:'可以说清的经历才拿来说明。以前救回了人，也不能替眼前尚未交接的事作保证。',
 };
 for(const node of story.nodes) node.text=node.text.replace(/\{(\w+)\}/g,(_,name:string)=>{if(!(name in fields))throw Error('此前经历字段无法读取');return fields[name];});
}
