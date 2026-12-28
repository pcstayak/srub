import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyPlacement,applyMove,applyBuild,legalMoves,legalBuilds,moveBlockReason,isWinningMove} from '../public/rules.js';
import {addEffect} from '../public/engine/status-effects.js';
const players=[{name:'A',god:'domovoy'},{name:'B',god:'leshy'}];
function make(start=0){
  let s=newGame(players,start);
  for(const id of start===0?['-2,0','2,0','-1,-1','1,1']:['2,0','-2,0','1,1','-1,-1'])s=applyPlacement(s,s.turn,id);
  return s;
}
test('both spirits may enter the other player’s construction at every unprotected level',()=>{
  for(const builder of [0,1]){
    for(const ward of [false]){
      for(const height of [1,2,3]){
        const mover=1-builder;
        let s=make(builder);
        const from=mover===1?'1,0':'-1,0',approach=builder===0?'-1,0':'1,0';
        s.positions[mover][0]=from;s.board[from].height=height-1;s.board['0,0'].height=height-1;
        s=applyMove(s,builder,0,approach);
        s=applyBuild(s,builder,'0,0',ward?'obereg':null);
        assert.equal(s.board['0,0'].height,height);
        assert.equal(s.board['0,0'].roof,false);
        assert(!Object.hasOwn(s.board['0,0'],'owner'));
        assert(legalMoves(s,mover,0).includes('0,0'),`builder ${builder}, ward ${ward}, height ${height}`);
        assert.equal(moveBlockReason(s,mover,0,'0,0'),null);
        assert.equal(isWinningMove(s,mover,0,'0,0'),height===3);
        s=applyMove(s,mover,0,'0,0');
        assert.equal(s.positions[mover][0],'0,0');
        assert.equal(s.status,height===3?'ended':'playing');
        if(height===3){assert.equal(s.winner,mover);assert.equal(s.reason,'height');assert.equal(s.last.action,null);}
        else assert(legalBuilds(s,mover).length);
      }
    }
  }
});
test('move feedback distinguishes elevation, occupied cells, ruins, distance, and effects',()=>{
  const s=make();const target='-1,0';
  s.board[target].height=3;
  assert.match(moveBlockReason(s,0,0,target),/со второго яруса/);
  s.board[target].height=2;
  assert.match(moveBlockReason(s,0,0,target),/один ярус/);
  s.board[target].height=1;
  assert.equal(moveBlockReason(s,0,0,target),null);
  s.board[target].roof=true;
  assert.match(moveBlockReason(s,0,0,target),/Руины/);
  s.board[target].roof=false;
  s.positions[1][0]=target;
  assert.match(moveBlockReason(s,0,0,target),/уже стоит дух/);
  s.positions[1][0]='2,0';s.board[target].height=0;
  addEffect(s,1,target,{kind:'windfall',durationTurns:2,restrict:{move:'all',build:'all'}});
  assert.match(moveBlockReason(s,0,0,target),/временно закрыта/);
  assert.match(moveBlockReason(s,0,0,'0,0'),/соседнюю/);
});
test('a winning move needs no legal build even when exiting a warded opponent structure',()=>{
  const s=make();
  for(const c of Object.values(s.board))c.roof=true;
  for(const id of s.positions.flat())s.board[id].roof=false;
  s.board['-2,0'].height=2;
  s.board['-1,0'].height=3;s.board['-1,0'].roof=false;
  addEffect(s,1,'-2,0',{kind:'ward',durationTurns:2,restrict:{move:'all',build:'all'}});
  assert.equal(moveBlockReason(s,0,0,'-1,0'),null);
  const result=applyMove(s,0,0,'-1,0');
  assert.equal(result.status,'ended');assert.equal(result.last.action,null);
});
