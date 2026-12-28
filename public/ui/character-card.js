// Card text and art are presentation-only. Resolve the current power association
// and its usage limit at render time, so reassigning or rebalancing a power
// automatically updates every card without touching historical lore.
import {CREATURES} from '../creatures/catalog.js';
import {BESTIARY} from '../creatures/bestiary.js';
import {POWERS} from '../powers/catalog.js';
import {ART} from '../art/catalog.js';
import {normalizeLocale,translate} from '../i18n.js';

export function powerUsesLabel(maxUses,locale){
  locale=normalizeLocale(locale);
  if(maxUses===null)return translate(locale,'Без ограничения');
  if(locale==='en')return maxUses+' '+(maxUses===1?'use':'uses')+' per game';
  return maxUses+' '+(new Intl.PluralRules('ru').select(maxUses)==='few'?'раза':'раз')+' за партию';
}
export function characterCard(id,locale,{creatures=CREATURES,bestiary=BESTIARY,powers=POWERS,art=ART}={}){
  const creature=creatures[id],entry=bestiary[id],portrait=art.portrait[id];
  if(!creature||!entry||!portrait)return null;
  const power=powers[creature.powerId];
  if(!power)return null;
  const t=text=>translate(normalizeLocale(locale),text);
  return {id,name:t(entry.name),subtitle:t(entry.subtitle),symbol:creature.symbol,color:creature.color,
    portrait,portraitAlt:t(entry.portraitAlt),powerName:t(power.name),powerIcon:power.icon,powerArtwork:art.powerToken?.[power.id]??null,
    powerDescription:t(power.description),powerUses:power.useLimitLabel?t(power.useLimitLabel):powerUsesLabel(power.maxUses,locale),
    lore:t(entry.lore),history:t(entry.history),sourceLabel:t(entry.sourceLabel),sourceUrl:entry.sourceUrl};
}
