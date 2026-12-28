import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyPlacement,applyMove,applyBuild,applyPower,legalPowerActions,applyResignation,legalBuilds} from '../public/rules.js';
import {actionablePawnTiles} from '../public/ui/actionable-pawns.js';
import {adjacent} from '../public/engine/board.js';

function placedGame(){
  let state=newGame([{name:'A',god:'domovoy'},{name:'B',god:'leshy'}],0);
  for(const id of ['-2,0','2,0','-1,-1','1,1'])state=applyPlacement(state,state.turn,id);
  return state;
}

test('both movable friendly pawns glow before selection; opponent and saving states do not glow',()=>{
  const state=placedGame(),snapshot=structuredClone(state);
  assert.deepEqual(actionablePawnTiles(state,true),new Set(state.positions[0]));
  assert.deepEqual(actionablePawnTiles(state,false),new Set());
  assert.deepEqual(state,snapshot);
});

test('a friendly pawn with no legal move does not glow even though it can be selected',()=>{
  const state=placedGame(),blocked=state.positions[0][0];
  for(const [id,cell] of Object.entries(state.board)){
    if(adjacent(blocked,id)&&!state.positions.flat().includes(id))Object.assign(cell,{height:3,roof:true});
  }
  assert.deepEqual(actionablePawnTiles(state,true),new Set([state.positions[0][1]]));
});

test('after moving, glow identifies only the builder including when a power is available',()=>{
  const state=placedGame();
  state.board['-1,0'].height=1;
  state.board['0,0'].height=1;
  const moved=applyMove(state,0,0,'-1,0');
  const actions=legalBuilds(moved);
  assert.ok(legalPowerActions(moved).some(action=>action.powerId==='obereg'));
  assert.deepEqual(actionablePawnTiles(moved,true,actions),new Set(['-1,0']));
  assert.deepEqual(actionablePawnTiles(moved,true,[]),new Set(['-1,0']));
  assert.deepEqual(actionablePawnTiles(moved,false,actions),new Set());
  const token=applyPower(moved,0,0,'0,0','obereg');const built=applyBuild(token,0,'-2,0');
  assert.deepEqual(actionablePawnTiles(built,true),new Set(built.positions[1]));
});

test('winning moves remain eligible, but placement and completed games do not glow',()=>{
  let state=newGame([{name:'A',god:'domovoy'},{name:'B',god:'leshy'}],0);
  state=applyPlacement(state,0,'-2,0');
  assert.deepEqual(actionablePawnTiles(state,true),new Set());
  state=placedGame();
  assert.deepEqual(actionablePawnTiles(applyResignation(state,0),true),new Set());
  state.board['-2,0'].height=2;
  state.board['-1,0'].height=3;
  assert.ok(actionablePawnTiles(state,true).has('-2,0'));
  assert.deepEqual(actionablePawnTiles(applyMove(state,0,0,'-1,0'),true),new Set());
});
