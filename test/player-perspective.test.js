import {test} from 'node:test';
import assert from 'node:assert/strict';
import {playerOrder} from '../public/ui/player-perspective.js';

test('host, guest and local play always put their own seat first',()=>{
  assert.deepEqual(playerOrder(0),[0,1]);
  assert.deepEqual(playerOrder(1),[1,0]);
  assert.deepEqual(playerOrder(),[0,1]);
});

test('display order retains original seat identities for actions and scores',()=>{
  const players=[{name:'Host',score:3},{name:'Guest',score:5}];
  assert.deepEqual(playerOrder(1).map(seat=>[seat,players[seat].score]),[[1,5],[0,3]]);
});
