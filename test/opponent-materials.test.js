import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {CREATURES} from '../public/creatures/catalog.js';
import {OPPONENT_TABLET_MATERIALS,opponentTabletMaterial} from '../public/art/catalog.js';

test('all patron doll palettes reuse one of four illustrated opponent materials',()=>{
  const expected={domovoy:'clay',healer:'clay',leshy:'slate',wolf:'ash',giant:'redwood',witch:'redwood',rusalka:'slate',nochnitsa:'ash'};
  for(const [id,g] of Object.entries(CREATURES)){
    assert.ok(Object.hasOwn(OPPONENT_TABLET_MATERIALS,g.color),id+' needs a palette mapping');
    if(id in expected)assert.equal(opponentTabletMaterial(g.color),expected[id]);
  }
  assert.deepEqual([...new Set(Object.values(OPPONENT_TABLET_MATERIALS))].sort(),['ash','clay','redwood','slate']);
  assert.equal(opponentTabletMaterial('future-color'),'ash');
  assert.equal(opponentTabletMaterial('constructor'),'ash');
});

test('opponent rendering uses the palette rather than seat and all plaques exist',async()=>{
  const read=path=>readFile(new URL('../public/'+path,import.meta.url));
  const js=(await read('app.js')).toString(),css=(await read('style.css')).toString();
  const opponents=js.slice(js.indexOf('function matchOpponents('),js.indexOf('function matchHoverContent('));
  assert.match(opponents,/material-\$\{opponentTabletMaterial\(g\.color\)\}/);
  assert.doesNotMatch(opponents,/material-\$\{i\}/);
  assert.match(opponents,/seatBadge\(state,i\)/);
  for(const name of new Set(Object.values(OPPONENT_TABLET_MATERIALS))){
    assert.ok(css.includes('.opponent-tablet.material-'+name));
    assert.ok(css.includes('/assets/opponent-'+name+'.webp'));
    assert.equal((await read('assets/opponent-'+name+'.webp')).toString('ascii',8,12),'WEBP');
  }
});

test('each material owns its ink color; both opponent labels inherit it',async()=>{
  const css=(await readFile(new URL('../public/style.css',import.meta.url))).toString();
  for(const name of new Set(Object.values(OPPONENT_TABLET_MATERIALS))){
    assert.match(css,new RegExp('material-'+name+'\\{--tablet-ink:#[0-9a-f]{6};'));
  }
  assert.match(css,/\.opponent-tablet \.match-identity b,\.opponent-tablet \.match-identity small\{color:var\(--tablet-ink,#2b241d\)\}/);
});
