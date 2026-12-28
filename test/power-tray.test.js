import {test} from 'node:test';
import assert from 'node:assert/strict';
import {powerTray} from '../public/ui/power-tray.js';
import {newGame,applyPlacement,applyMove,powerInfo} from '../public/rules.js';
import {createPowerPreview,moveDisplayState} from '../public/ui/move-preview.js';
import {ART} from '../public/art/catalog.js';

test('individual wells remain occupied until the exact selected piece is spent',()=>{
  const info={power:{id:'obereg'},remaining:2,maxUses:2};
  const before=powerTray(info);
  assert.deepEqual(before.occupied,[true,true]);
  const after=powerTray({...info,remaining:1},before,0);
  assert.deepEqual(after.occupied,[false,true]);
  assert.deepEqual(before.occupied,[true,true]);
  const restored=powerTray(info,after,0);
  assert.deepEqual(restored.occupied,[true,true]);
  assert.deepEqual(powerTray({...info,remaining:0},after,1).occupied,[false,false]);
});
test('variable, unlimited and large reserves do not require new art or fixed slots',()=>{
  assert.deepEqual(powerTray({power:{id:'other'},maxUses:3,remaining:2}).occupied,[true,true,false]);
  assert.deepEqual(powerTray({power:{id:'other'},maxUses:null,remaining:null}).occupied,[true]);
  assert.equal(powerTray({power:{id:'other'},maxUses:9,remaining:8}).stacked,true);
  assert.deepEqual(powerTray({power:{id:'other'},maxUses:9,remaining:0}).occupied,[false]);
  assert.equal(ART.powerToken.obereg,ART.effect.ward);
  assert.equal(ART.powerToken.burelom,ART.effect.windfall);
});
test('a power drop immediately previews token placement and use count, without changing real state',()=>{
  let state=newGame([{name:'A',god:'domovoy'},{name:'B',god:'leshy'}],1);
  for(const id of ['-2,0','2,0','-1,-1','1,1'])state=applyPlacement(state,state.turn,id);
  state=applyMove(state,1,0,'-1,0');
  const original=structuredClone(state),preview=createPowerPreview(state,1,0,'-2,0','burelom',7);
  assert.ok(preview);const display=moveDisplayState(state,7,preview);
  assert.equal(display.effects[0].target,'-2,0');
  assert.equal(powerInfo(display,1).remaining,1);
  assert.equal(powerInfo(state,1).remaining,2);
  assert.deepEqual(state,original);
  assert.equal(moveDisplayState(state,8,preview),state);
  assert.equal(createPowerPreview(state,1,0,'2,0','burelom',7),null);
});
