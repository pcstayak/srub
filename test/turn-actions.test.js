import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyPlacement,applyMove,applyBuild,applyPower,legalPowerActions,legalBuilds,legalMoves,applyResignation} from '../public/rules.js';
import {turnActions,targetingModel,targetIntent} from '../public/ui/turn-actions.js';
import {playablePowerTargets} from '../public/ui/power-tray.js';

function game(start=0){
  let state=newGame([{name:'A',god:'domovoy'},{name:'B',god:'leshy'}],start);
  for(const id of ['-2,0','2,0','-1,-1','1,1'])state=applyPlacement(state,state.turn,id);
  return state;
}
test('placement and movement are single-click intents with the existing payload',()=>{
  const placing=newGame([{name:'A',god:'domovoy'},{name:'B',god:'leshy'}]);
  const m=targetingModel(turnActions(placing,true));
  assert.deepEqual(targetIntent(m.targets,'0,0'),{kind:'commit',action:{group:'place',target:'0,0',op:'place',data:{target:'0,0'}}});
  const state=game();
  const move=targetingModel(turnActions(state,true,0));
  assert.deepEqual([...move.targets.keys()],legalMoves(state,0,0));
  assert.deepEqual(targetIntent(move.targets,'-1,0').action.data,{figure:0,move:'-1,0'});
});
test('normal construction defaults to one click even where a power is possible',()=>{
  const state=game();state.board['0,0'].height=1;
  const moved=applyMove(state,0,0,'-1,0'),snapshot=structuredClone(moved);
  const actions=turnActions(moved,true),normal=targetingModel(actions);
  const ordinary=targetIntent(normal.targets,'0,0');
  assert.equal(ordinary.kind,'commit');assert.equal(ordinary.action.data.powerId,null);
  const ability=targetingModel(actions,'obereg');
  const ward=targetIntent(ability.targets,'0,0');
  assert.deepEqual(ward.action.data,{figure:0,target:'0,0',powerId:'obereg'});
  assert.equal(targetIntent(ability.targets,'-2,0').kind,'none');
  assert.deepEqual(moved,snapshot);
  assert.doesNotThrow(()=>applyPower(moved,0,ward.action.data.figure,ward.action.data.target,ward.action.data.powerId));
});
test('selecting and dragging a token expose the same legal power targets without fallback',()=>{
  const moved=applyMove(game(1),1,0,'-1,0'),actions=turnActions(moved,true);
  const normal=targetingModel(actions),power=targetingModel(actions,'burelom');
  assert.ok(power.targets.size>0);
  assert.ok([...power.targets.values()].every(list=>list.length===1&&list[0].powerId==='burelom'));
  assert.deepEqual([...power.targets.values()].flat(),playablePowerTargets(actions,'burelom'));
  const regrouped=[...normal.targets.values(),...power.targets.values()].flat();
  assert.deepEqual(regrouped.map(a=>JSON.stringify(a.data)).sort(),[...legalBuilds(moved).map(a=>JSON.stringify({target:a.target,powerId:null})),...legalPowerActions(moved).map(a=>JSON.stringify({figure:a.figure,target:a.target,powerId:a.powerId}))].sort());
  assert.equal(targetingModel(actions,'unknown').targets.size,0);
});
test('no out-of-turn, pending, exhausted, or finished-game power options leak into the interface',()=>{
  const moved=applyMove(game(1),1,0,'-1,0');
  moved.powerStates[1].used=2;
  const actions=turnActions(moved,true);
  assert.ok(actions.length>0&&actions.every(a=>!a.powerId));
  assert.equal(targetingModel(actions,'burelom').targets.size,0);
  assert.equal(targetingModel(turnActions(moved,false)).targets.size,0);
  assert.equal(targetingModel(turnActions(applyResignation(moved,1),true)).targets.size,0);
  assert.equal(targetIntent(targetingModel(actions).targets,'5,5').kind,'none');
});
test('immediate winning moves are still committed without a construction choice',()=>{
  const state=game();state.board['-2,0'].height=2;state.board['-1,0'].height=3;
  const intent=targetIntent(targetingModel(turnActions(state,true,0)).targets,'-1,0');
  assert.equal(intent.kind,'commit');assert.equal(intent.action.winning,true);
});
