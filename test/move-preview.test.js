import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyPlacement,applyMove,occupiedBy} from '../public/rules.js';
import {createMovePreview,moveDisplayState} from '../public/ui/move-preview.js';

function placedGame(){
  let state=newGame([{name:'A',god:'domovoy'},{name:'B',god:'leshy'}],0);
  for(const id of ['-2,0','2,0','-1,-1','1,1'])state=applyPlacement(state,state.turn,id);
  return state;
}

test('move preview keeps the dropped pawn and movement route at the destination before confirmation',()=>{
  const state=placedGame(),snapshot=structuredClone(state),revision=9;
  const preview=createMovePreview(state,0,0,'-1,0',revision);
  const displayed=moveDisplayState(state,revision,preview);
  assert.equal(occupiedBy(displayed,'-2,0'),null);
  assert.deepEqual(occupiedBy(displayed,'-1,0'),{seat:0,figure:0});
  assert.deepEqual(displayed.pendingMove.path,['-2,0','-1,0']);
  assert.deepEqual(state,snapshot,'authoritative state is not mutated');
  assert.equal(state.phase,'move');
  const confirmed=applyMove(state,0,0,'-1,0');
  assert.deepEqual(moveDisplayState(confirmed,revision+1,preview),displayed);
});

test('rejected, illegal, or superseded moves cannot leave a phantom pawn on the board',()=>{
  const state=placedGame(),revision=9;
  const preview=createMovePreview(state,0,0,'-1,0',revision);
  assert.ok(preview);
  assert.equal(moveDisplayState(state,revision,null),state);
  assert.equal(moveDisplayState(state,revision+1,preview),state);
  assert.equal(createMovePreview(state,0,0,'2,0',revision),null);
  assert.equal(createMovePreview(state,1,0,'1,0',revision),null);
});

test('a winning preview draws the pawn on the completed house without mutating the authoritative game',()=>{
  const state=placedGame(),revision=9;
  state.board['-2,0'].height=2;
  state.board['-1,0'].height=3;
  const preview=createMovePreview(state,0,0,'-1,0',revision);
  const displayed=moveDisplayState(state,revision,preview);
  assert.equal(displayed.status,'ended');
  assert.deepEqual(occupiedBy(displayed,'-1,0'),{seat:0,figure:0});
  assert.deepEqual(displayed.last.path,['-2,0','-1,0']);
  assert.equal(state.status,'playing');
  assert.equal(state.winner,null);
});
