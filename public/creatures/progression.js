// Single source of truth for prerequisite edges, price, and reward affinity.
// Starter patrons sit on the trunk, but each earns its own branch's water.
export const CHARACTER_GRAPH=Object.freeze([
  {id:'domovoy',region:'trunk',affinity:'life',requires:[],cost:0},
  {id:'leshy',region:'trunk',affinity:'death',requires:[],cost:0},
  {id:'wolf',region:'roots',affinity:'death',requires:['leshy'],cost:1},
  {id:'giant',region:'crown',affinity:'life',requires:['domovoy'],cost:1},
  {id:'healer',region:'crown',affinity:'life',requires:['domovoy'],cost:1},
  {id:'witch',region:'roots',affinity:'death',requires:['leshy'],cost:1},
  {id:'rusalka',region:'crown',affinity:'life',requires:['healer'],cost:1},
  {id:'mara',region:'roots',affinity:'death',requires:['nochnitsa'],cost:1},
  {id:'vodyanoi',region:'crown',affinity:'life',requires:['rusalka'],cost:1},
  {id:'nochnitsa',region:'roots',affinity:'death',requires:['witch'],cost:1},
].map(n=>Object.freeze({...n,requires:Object.freeze(n.requires)})));
export const STARTER_IDS=Object.freeze(CHARACTER_GRAPH.filter(n=>n.cost===0).map(n=>n.id));
export const ALL_CHARACTER_IDS=Object.freeze(CHARACTER_GRAPH.map(n=>n.id));
export const WATER_LABELS=Object.freeze({life:'Живая вода',death:'Мёртвая вода'});
export const progressionNode=id=>CHARACTER_GRAPH.find(n=>n.id===id);
export const initialProgress=()=>({unlocked:[...STARTER_IDS],water:{life:0,death:0}});
export function unlockStatus(progress,id){
  const node=progressionNode(id);
  if(!node)return {reason:'unknown',available:false};
  if(progress.unlocked.includes(id))return {node,reason:'unlocked',available:false};
  const missing=node.requires.filter(req=>!progress.unlocked.includes(req));
  if(missing.length)return {node,missing,reason:'prerequisite',available:false};
  if((progress.water?.[node.affinity]??0)<node.cost)return {node,reason:'water',available:false};
  return {node,available:true};
}
export function unlockCharacter(progress,id){
  const status=unlockStatus(progress,id);
  if(status.reason==='unlocked')return progress;
  if(!status.available)throw Error(status.reason==='water'?'Недостаточно воды.':status.reason==='prerequisite'?'Сначала откройте предыдущих персонажей.':'Этот персонаж недоступен.');
  const {node}=status;
  return {...progress,unlocked:[...progress.unlocked,id],water:{...progress.water,[node.affinity]:progress.water[node.affinity]-node.cost}};
}
export function winReward(progress,id){
  const node=progressionNode(id);
  if(!node)return progress;
  return {...progress,water:{...progress.water,[node.affinity]:(progress.water[node.affinity]??0)+1}};
}
