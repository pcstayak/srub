import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyPlacement,applyMove,applyBuild,legalBuilds,legalMoves,applyResignation} from '../public/rules.js';
import {turnActions,groupTurnActions,targetIntent,normalizeActionStyle} from '../public/ui/turn-actions.js';

function game(start=0){
  let state=newGame([{name:'A',god:'domovoy'},{name:'B',god:'leshy'}],start);
  for(const id of ['-2,0','2,0','-1,-1','1,1'])state=applyPlacement(state,state.turn,id);
  return state;
}
test('placement and movement are single-click intents with the existing payload',()=>{
  const placing=newGame([{name:'A',god:'domovoy'},{name:'B',god:'leshy'}]);
  for(const style of ['tile','action']){
    const m=groupTurnActions(turnActions(placing,true),style);
    const intent=targetIntent(m.targets,'0,0');
    assert.deepEqual(intent,{kind:'commit',action:{group:'place',target:'0,0',op:'place',data:{target:'0,0'}}});
    const state=game();
    const move=groupTurnActions(turnActions(state,true,0),style);
    assert.deepEqual([...move.targets.keys()],legalMoves(state,0,0));
    assert.deepEqual(targetIntent(move.targets,'-1,0').action.data,{figure:0,move:'-1,0'});
  }
});
test('tile-first only asks when a target supports multiple actions',()=>{
  const state=game();
  state.board['0,0'].height=1;
  const moved=applyMove(state,0,0,'-1,0'),snapshot=structuredClone(moved);
  const actions=turnActions(moved,true),tile=groupTurnActions(actions,'tile');
  assert.equal(targetIntent(tile.targets,'-2,0').kind,'commit');
  const intent=targetIntent(tile.targets,'0,0');
  assert.equal(intent.kind,'choose');
  assert.deepEqual(intent.choices.map(a=>a.data),[{target:'0,0',powerId:null},{target:'0,0',powerId:'obereg'}]);
  assert.deepEqual(moved,snapshot,'opening a choice cannot modify the match');
  for(const choice of intent.choices)assert.doesNotThrow(()=>applyBuild(moved,0,choice.data.target,choice.data.powerId));
});
test('action-first exposes exactly the same legal choices, filtered by the selected group',()=>{
  const moved=applyMove(game(1),1,0,'-1,0'),actions=turnActions(moved,true);
  const tile=groupTurnActions(actions,'tile'),standard=groupTurnActions(actions,'action');
  const special=groupTurnActions(actions,'action','power:burelom');
  assert.equal(standard.selection,'build');
  assert.ok(special.targets.size>0);
  assert.ok([...special.targets.values()].every(list=>list.length===1&&list[0].powerId==='burelom'));
  const regrouped=[...tile.targets.values()].flat();
  assert.deepEqual(regrouped.map(a=>JSON.stringify(a.data)).sort(),legalBuilds(moved).map(a=>JSON.stringify({target:a.target,powerId:a.powerId??null})).sort());
  assert.deepEqual([...special.groups.values()].flat(),actions);
  assert.equal(groupTurnActions(actions,'action','power:unknown').selection,'build');
});
test('no out-of-turn, pending, exhausted, or finished-game options leak into either interface',()=>{
  const moved=applyMove(game(1),1,0,'-1,0');
  moved.powerStates[1].used=2;
  const actions=turnActions(moved,true);
  assert.ok(actions.length>0);
  assert.ok(actions.every(a=>!a.powerId));
  for(const style of ['tile','action']){
    assert.equal(groupTurnActions(turnActions(moved,false),style).targets.size,0);
    assert.equal(groupTurnActions(turnActions(applyResignation(moved,1),true),style).targets.size,0);
    assert.equal(targetIntent(groupTurnActions(actions,style).targets,'5,5').kind,'none');
  }
  assert.equal(normalizeActionStyle(undefined),'tile');
});
test('both views preserve immediate winning moves',()=>{
  const state=game();state.board['-2,0'].height=2;state.board['-1,0'].height=3;
  for(const style of ['tile','action']){
    const intent=targetIntent(groupTurnActions(turnActions(state,true,0),style).targets,'-1,0');
    assert.equal(intent.kind,'commit');assert.equal(intent.action.winning,true);
  }
});
