import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pawnEffectsAt,playerEffectsAt,pawnUnavailable} from '../public/ui/pawn-status.js';
test('pawn effects are attached to a specific owner and figure; control and unavailable are reusable',()=>{
 const state={pawnEffects:[{seat:0,figure:1,kind:'control',controller:1},{seat:1,figure:0,kind:'immune'}],playerEffects:[{seat:1,kind:'ward'}]};
 assert.equal(pawnUnavailable(state,0,1),true);
 assert.equal(pawnUnavailable(state,0,0),false);
 assert.equal(pawnUnavailable(state,1,0),false);
 assert.equal(pawnEffectsAt(state,1,0).length,1);
 assert.equal(playerEffectsAt(state,1).length,1);
 assert.deepEqual(pawnEffectsAt({},0,0),[]);
});
