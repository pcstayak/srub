import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {CREATURES} from '../public/creatures/catalog.js';
import {BESTIARY} from '../public/creatures/bestiary.js';
import {POWERS} from '../public/powers/catalog.js';
import {ART} from '../public/art/catalog.js';
import {translate,EN} from '../public/i18n.js';
import {characterCard,powerUsesLabel} from '../public/ui/character-card.js';

test('each starter has a separate illustrated bestiary card with bilingual lore and source',async()=>{
 for(const id of Object.keys(CREATURES)){
  const entry=BESTIARY[id];assert.ok(entry);
  for(const [key,text] of Object.entries(entry))if(key!=='sourceUrl'){
   assert(Object.hasOwn(EN,text),'Missing translation: '+key+' of '+id);
   assert(!/[А-Яа-яЁёІіЎў]/.test(translate('en',text)));
  }
  for(const locale of ['ru','en']){
   const card=characterCard(id,locale);
   assert.equal(card.name,translate(locale,entry.name));
   assert.equal(card.symbol,CREATURES[id].symbol);
   assert.equal(card.portrait,ART.portrait[id]);
   assert.notEqual(card.portrait,ART.pawn[id]);
   assert.equal(card.powerName,translate(locale,POWERS[CREATURES[id].powerId].name));
   assert.equal(card.powerDescription,translate(locale,POWERS[CREATURES[id].powerId].description));
   assert.equal(card.powerUses,(POWERS[CREATURES[id].powerId].useLimitLabel?translate(locale,POWERS[CREATURES[id].powerId].useLimitLabel):powerUsesLabel(POWERS[CREATURES[id].powerId].maxUses,locale)));
   assert.equal(new URL(card.sourceUrl).protocol,'https:');
   assert(card.lore&&card.history&&card.portraitAlt);
  }
  for(const art of [ART.portrait[id],ART.avatar[id],ART.pawn[id],ART.powerToken[CREATURES[id].powerId]]){const webp=await readFile(new URL('../public'+art,import.meta.url));assert.equal(webp.subarray(0,4).toString(),'RIFF');assert.equal(webp.subarray(8,12).toString(),'WEBP');}
 }
 assert.equal(characterCard('unknown','en'),null);
});
test('power reassignment and independent limits are reflected without editing creature lore',()=>{
 const creatures={...CREATURES,domovoy:{...CREATURES.domovoy,powerId:'burelom'}};
 const powers={...POWERS,burelom:{...POWERS.burelom,maxUses:5}};
 const card=characterCard('domovoy','ru',{creatures,powers});
 assert.equal(card.powerName,'Бурелом');
 assert.equal(card.powerUses,'5 раз за партию');
 assert.equal(card.lore,BESTIARY.domovoy.lore);
 assert.equal(card.powerDescription,powers.burelom.description);
 assert.equal(powerUsesLabel(null,'ru'),'Без ограничения');
 assert.equal(powerUsesLabel(null,'en'),'Unlimited');
 assert.equal(powerUsesLabel(1,'ru'),'1 раз за партию');
 assert.equal(powerUsesLabel(22,'ru'),'22 раза за партию');
 assert.equal(powerUsesLabel(1,'en'),'1 use per game');
});
