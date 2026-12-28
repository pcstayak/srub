// Draw real prerequisites as a branching tree, not a painted background.
import {CHARACTER_GRAPH,WATER_LABELS,unlockStatus} from '../creatures/progression.js';
import {CREATURES} from '../creatures/catalog.js';
import {ART} from '../art/catalog.js';
import {translate} from '../i18n.js';
import {layoutCharacterTree} from './tree-layout.js';
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const graph=layoutCharacterTree(CHARACTER_GRAPH);
export const graphHasCharacter=id=>Object.hasOwn(CREATURES,id)&&CHARACTER_GRAPH.some(n=>n.id===id);
export function waterBalance(water,locale){
  const t=s=>escape(translate(locale,s));
  return `<div class="water-balances">${['life','death'].map(kind=>`<span class="water-balance ${kind}"><i class="water-drop" aria-hidden="true"></i><span>${t(WATER_LABELS[kind])}</span><b>${water?.[kind]??0}</b></span>`).join('')}</div>`;
}
export function renderCharacterTree(unlocked,locale,water=null){
  const t=s=>escape(translate(locale,s)),has=new Set(unlocked);
  const paths=graph.structure.map(s=>`<path class="tree-stroke ${s.region}" d="${s.d}" stroke-width="${s.weight}"></path><path class="tree-grain ${s.region}" d="${s.d}" stroke-width="${Math.max(1,s.weight*.16)}"></path>`).join('');
  const edges=graph.edges.map(e=>`<g data-from="${escape(e.from)}" data-to="${escape(e.to)}" class="tree-edge ${e.region} ${has.has(e.from)&&has.has(e.to)?'unlocked':'locked'}"><path class="tree-stroke dependency ${e.region}" d="${e.d}" stroke-width="${e.weight}"></path><path class="tree-grain ${e.region}" d="${e.d}" stroke-width="1.3"></path></g>`).join('');
  const nodes=graph.nodes.map(n=>{
    const creature=CREATURES[n.id];if(!creature)return '';
    const name=t(creature.name),active=has.has(n.id),status=t(active?'Доступен':'Закрыт');
    const affordable=!active&&water&&unlockStatus({unlocked,water},n.id).available;
    return `<button type="button" class="tree-node ${escape(creature.color)} ${active?'unlocked':'locked'} ${affordable?'unlockable':''}" data-card="${escape(n.id)}" data-hover-card="tree-character" data-region="${n.region}" style="--x:${n.x/graph.width*100}%;--y:${n.y}px" aria-label="${name}, ${status}"><span class="tree-medallion"><img src="${escape(ART.avatar[n.id]??ART.pawn[n.id])}" alt="" draggable="false"></span>${active?`<b>${name}</b>`:`<span class="tree-lock ${affordable?n.affinity:''}" aria-hidden="true">${affordable?'<i class="water-drop"></i>'+n.cost:'✦'}</span>`}</button>`;
  }).join('');
  return `<div class="tree-viewport" tabindex="0" aria-label="${t('Древо персонажей')}"><div class="tree-graph" style="--graph-height:${graph.height}px;--graph-width:${graph.width}px;--graph-min-width:${graph.minWidth}px">
    <div class="tree-region crown"><h3>${t('Крона')}</h3></div>
    <svg viewBox="0 0 ${graph.width} ${graph.height}" preserveAspectRatio="none" class="tree-connections" aria-hidden="true" focusable="false">${paths}${edges}</svg>
    ${nodes}<div class="tree-region roots"><h3>${t('Корни')}</h3></div>
  </div></div>`;
}
