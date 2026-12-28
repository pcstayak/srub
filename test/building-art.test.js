import test from 'node:test';
import assert from 'node:assert/strict';
import {access} from 'node:fs/promises';
import {ART,buildingLabel,constructionLabel} from '../public/art/catalog.js';
test('building presentation follows timber 1 → timber 2 → house → ruin; legacy roof flag remains the blocker',async()=>{
  assert.equal(ART.building[1],'/assets/tier-1.webp');
  assert.equal(ART.building[2],'/assets/tier-2.webp');
  assert.equal(ART.building[3],'/assets/house.webp');
  assert.equal(ART.building.roof,'/assets/ruin.webp');
  assert.match(buildingLabel({height:3,roof:false}),/Готовая изба/);
  assert.match(buildingLabel({height:3,roof:true}),/руины/);
  assert.equal(constructionLabel({height:2,roof:false}),'Достроить избу');
  assert.equal(constructionLabel({height:3,roof:false}),'Разрушить избу');
  for(const path of Object.values(ART.building))await access(new URL('../public'+path,import.meta.url));
});
