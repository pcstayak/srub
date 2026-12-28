import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {EN,LOCALES,normalizeLocale,translate} from '../public/i18n.js';
import {CREATURES} from '../public/creatures/catalog.js';
import {POWERS} from '../public/powers/catalog.js';
import {buildingLabel,constructionLabel} from '../public/art/catalog.js';
const hasTranslation=message=>{
 assert(Object.hasOwn(EN,message),'Missing English translation: '+message);
 assert(!/[А-Яа-яЁё]/.test(translate('en',message)),'Unexpected Cyrillic: '+message);
 assert.equal(translate('ru',message),message);
};
test('only Russian and English are supported and Russian is the default',()=>{
 assert.deepEqual(LOCALES,['ru','en']);
 for(const invalid of [null,'','fr','EN',undefined])assert.equal(normalizeLocale(invalid),'ru');
 assert.equal(translate('en','Сруб'),'Srub');
 assert.equal(translate('ru','Сруб'),'Сруб');
 assert.equal(translate('en','Unknown text'),'Unknown text');
});
test('all character, power, structure and effect descriptions have English translations',()=>{
 for(const c of Object.values(CREATURES))for(const key of ['name','title','detail'])hasTranslation(c[key]);
 for(const p of Object.values(POWERS))for(const key of ['name','description','instructions','actionLabel','lastAction'])hasTranslation(p[key]);
 for(let height=0;height<=3;height++){
  hasTranslation(buildingLabel({height,roof:false}));
  hasTranslation(constructionLabel({height}));
 }
 hasTranslation(buildingLabel({height:3,roof:true}));
});
test('explicit UI labels and static rules markup have complete English translations',async()=>{
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
 for(const m of source.matchAll(/\bt\('([^']*[А-Яа-яЁё][^']*)'\)/g))hasTranslation(m[1]);
 const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
 for(const m of html.matchAll(/data-i18n>([^<]+)</g))hasTranslation(m[1]);
 for(const m of html.matchAll(/data-i18n-aria="([^"]+)"/g))hasTranslation(m[1]);
});
test('known game/server errors have English equivalents without mutating rules',async()=>{
 for(const path of ['public/rules.js','public/room-flow.js','public/engine/board.js','public/engine/power-engine.js','lib/game-service.js','api/game.js','public/app.js']){
  const source=await readFile(new URL('../'+path,import.meta.url),'utf8');
  for(const m of source.matchAll(/(?:Error\(|fail\(\d+,|error=|return )'([^'\n]*[А-Яа-яЁё][^'\n]*)'/g))hasTranslation(m[1]);
 }
});
