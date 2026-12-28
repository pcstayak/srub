// Render real graph edges and focusable HTML character nodes in the same
// coordinate system. SVG paths are geometry, not a decorative background.
import {CHARACTER_GRAPH} from '../creatures/progression.js';
import {CREATURES} from '../creatures/catalog.js';
import {ART} from '../art/catalog.js';
import {characterCard} from './character-card.js';
import {translate} from '../i18n.js';
import {layoutCharacterTree} from './tree-layout.js';
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const graph=layoutCharacterTree(CHARACTER_GRAPH);
export const graphHasCharacter=id=>Object.hasOwn(CREATURES,id)&&CHARACTER_GRAPH.some(n=>n.id===id);
export function renderCharacterTree(unlocked,locale){
  const t=s=>escape(translate(locale,s)),has=new Set(unlocked);
  const pathMarkup=(s)=>`<path class="tree-stroke ${s.region}" d="${s.d}" stroke-width="${s.weight}" vector-effect="non-scaling-stroke"></path>`;
  const edges=graph.edges.map(e=>`<path class="tree-stroke dependency ${e.region} ${has.has(e.from)&&has.has(e.to)?'unlocked':'locked'}" data-from="${escape(e.from)}" data-to="${escape(e.to)}" d="${e.d}" stroke-width="3" vector-effect="non-scaling-stroke"></path>`).join('');
  const tips=graph.tips.map(p=>`<circle class="tree-tip ${p.region}" cx="${p.x}" cy="${p.y}" r="3.8" vector-effect="non-scaling-stroke"></circle>`).join('');
  const nodes=graph.nodes.map(n=>{
    const creature=CREATURES[n.id],card=characterCard(n.id,locale);
    if(!creature)return '';
    const name=escape(card?.name??translate(locale,creature.name)),status=t(has.has(n.id)?'Доступен':'Закрыт');
    const description=n.requires.length?t('Требуются')+': '+n.requires.map(id=>escape(characterCard(id,locale)?.name??translate(locale,CREATURES[id]?.name??id))).join(', '):'';
    return `<button type="button" class="tree-node ${escape(creature.color)} ${has.has(n.id)?'unlocked':'locked'}" data-card="${escape(n.id)}" data-region="${n.region}" style="--x:${n.x/graph.width*100}%;--y:${n.y}px" aria-label="${t('Открыть карточку')}: ${name}, ${status}${description?', '+description:''}" ${description?'title="'+description+'"':''} ${card?'':'disabled'}><span class="tree-medallion">${ART.pawn[n.id]?'<img src="'+escape(ART.pawn[n.id])+'" alt="" draggable="false">':'<span class="tree-sigil" aria-hidden="true">'+escape(creature.symbol)+'</span>'}</span><b>${name}</b><small>${status}</small></button>`;
  }).join('');
  return `<div class="tree-viewport" tabindex="0" aria-label="${t('Древо персонажей')}"><div class="tree-graph" style="--graph-height:${graph.height}px;--graph-width:${graph.width}px;--graph-min-width:${graph.minWidth}px">
    <div class="tree-region crown"><h3>${t('Крона')}</h3><p>${t('Победы персонажей кроны')}</p></div>
    <svg viewBox="0 0 ${graph.width} ${graph.height}" preserveAspectRatio="none" class="tree-connections" aria-hidden="true" focusable="false">${graph.structure.map(pathMarkup).join('')}${edges}${tips}</svg>
    ${nodes}
    <div class="tree-region roots"><h3>${t('Корни')}</h3><p>${t('Победы персонажей корней')}</p></div>
  </div></div>`;
}
