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
  const limb=s=>`<path class="tree-limb ${s.region}" d="${s.shape}"></path><path class="tree-grain ${s.region}" d="${s.d}" stroke-width="${Math.max(.75,s.weight*.12)}"></path>`;
  const paths=graph.structure.map(limb).join('');
  const leaves=graph.leaves.map(p=>`<path class="tree-leaf shade-${p.shade}" transform="translate(${p.x} ${p.y}) rotate(${p.angle})" d="M0 4 Q-7 -3 0 -16 Q9 -3 0 4 Z"></path>`).join('');
  const edges=graph.edges.map(e=>`<g data-from="${escape(e.from)}" data-to="${escape(e.to)}" class="tree-edge ${e.region} ${has.has(e.from)&&has.has(e.to)?'unlocked':'locked'}">${limb(e)}</g>`).join('');
  const nodes=graph.nodes.map(n=>{
    const creature=CREATURES[n.id];if(!creature)return '';
    const name=t(creature.name),active=has.has(n.id),status=t(active?'Доступен':'Закрыт');
    const affordable=!active&&water&&unlockStatus({unlocked,water},n.id).available;
    return `<button type="button" class="tree-node ${escape(creature.color)} ${active?'unlocked':'locked'} ${affordable?'unlockable':''}" data-card="${escape(n.id)}" data-hover-card="tree-character" data-region="${n.region}" style="--x:${n.x/graph.width*100}%;--y:${n.y}px" aria-label="${name}, ${status}"><span class="tree-medallion"><img src="${escape(ART.avatar[n.id]??ART.pawn[n.id])}" alt="" draggable="false"></span>${active?`<b>${name}</b>`:`<span class="tree-lock ${affordable?n.affinity:''}" aria-hidden="true">${affordable?'<i class="water-drop"></i>'+n.cost:'<i class="lock-glyph"></i>' }</span>`}</button>`;
  }).join('');
  return `<div class="tree-viewport" tabindex="0" aria-label="${t('Древо персонажей')}"><div class="tree-graph" style="--graph-height:${graph.height}px;--graph-width:${graph.width}px;--graph-min-width:${graph.minWidth}px">
    <div class="tree-region crown"><h3>${t('Крона')}</h3></div>
    <svg viewBox="0 0 ${graph.width} ${graph.height}" preserveAspectRatio="none" class="tree-connections" aria-hidden="true" focusable="false">${paths}${edges}${leaves}</svg>
    ${nodes}<div class="tree-region roots"><h3>${t('Корни')}</h3></div>
  </div></div>`;
}
