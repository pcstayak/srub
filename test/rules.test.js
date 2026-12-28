import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyPlacement,legalPlacements,legalMoves,legalBuilds,applyMove,applyBuild,canTurn,isWinningMove} from '../public/rules.js';
const players=[{name:'A',god:'domovoy'},{name:'B',god:'leshy'}];
function make(startSeat=0){
 let s=newGame(players,startSeat);
 for(const p of startSeat===0?['-2,0','2,0','-1,-1','1,1']:['2,0','-2,0','1,1','-1,-1'])s=applyPlacement(s,s.turn,p);
 return s;
}
test('empty 19-hex board and alternate free placement for either starting player',()=>{
 for(const start of [0,1]){
  let s=newGame(players,start);assert.equal(Object.keys(s.board).length,19);assert.deepEqual(s.positions,[[],[]]);assert.equal(legalPlacements(s).length,19);
  for(let n=0;n<4;n++){
   assert.equal(s.turn,(start+n)%2);
   const c=legalPlacements(s)[0];assert.throws(()=>applyPlacement(s,1-s.turn,c));
   s=applyPlacement(s,s.turn,c);
   assert.equal(new Set(s.positions.flat()).size,n+1);
  }
  assert.equal(s.status,'playing');assert.equal(s.phase,'move');assert.equal(s.turn,start);assert.deepEqual(s.positions.map(p=>p.length),[2,2]);
 }
});
test('cannot place occupied cells or move before placement finishes',()=>{
 let s=newGame(players,0);s=applyPlacement(s,0,'0,0');
 assert.throws(()=>applyPlacement(s,1,'0,0'));assert.throws(()=>applyMove(s,1,0,'-1,0'));
 assert.throws(()=>applyBuild(s,1,'0,0'));
});
test('one-level ascent, unrestricted descent, occupied and roof blocked',()=>{
 const s=make();s.board['-1,0'].height=2;assert(!legalMoves(s,0,0).includes('-1,0'));
 s.board['-1,0'].height=1;assert(legalMoves(s,0,0).includes('-1,0'));
 s.board['-1,0'].height=3;s.board['-1,0'].roof=true;s.board['-2,0'].height=2;
 assert(!legalMoves(s,0,0).includes('-1,0'));assert(legalMoves(s,0,0).includes('-2,1'));assert(!legalMoves(s,0,0).includes('-1,-1'));
});
test('movement commits without ending turn, mandatory build including vacated cell',()=>{
 const s=make();s.board['0,0'].height=1;const m=applyMove(s,0,0,'-1,0');
 assert.equal(m.positions[0][0],'-1,0');assert.equal(m.phase,'build');assert.equal(m.turn,0);assert.equal(m.pendingMove.from,'-2,0');
 assert.equal(s.positions[0][0],'-2,0');assert.throws(()=>applyMove(m,0,1,'0,-1'));assert.throws(()=>applyBuild(m,1,'0,0'));
 const targets=legalBuilds(m).map(a=>a.target);assert(targets.includes('-2,0'));assert(targets.includes('0,0'));assert(!targets.includes('-1,-1'));assert(!targets.includes('-1,0'));
 const n=applyBuild(m,0,'0,0');assert.equal(n.board['0,0'].height,2);assert.equal(n.turn,1);assert.equal(n.phase,'move');assert.equal(n.pendingMove,null);
 assert.equal(n.last.action.kind,'build');assert.throws(()=>applyBuild(n,0,'0,0'));
});
test('roof only at three; automatic action, permanent blocker',()=>{
 let s=make();s.board['0,0'].height=2;
 let m=applyMove(s,0,0,'-1,0');assert.deepEqual(legalBuilds(m).find(a=>a.target==='0,0'),{kind:'build',target:'0,0'});
 const n=applyBuild(m,0,'0,0');assert.equal(n.board['0,0'].height,3);assert.equal(n.board['0,0'].roof,false);
 s=make();s.board['0,0'].height=3;m=applyMove(s,0,0,'-1,0');assert.equal(legalBuilds(m).find(a=>a.target==='0,0').kind,'roof');
 const capped=applyBuild(m,0,'0,0');assert(capped.board['0,0'].roof);assert.equal(capped.board['0,0'].height,3);
 capped.turn=0;capped.board['-1,0'].height=2;assert(!legalMoves(capped,0,0).includes('0,0'));
});
test('immediate ascent victory; other figure may be on the ground, no build action',()=>{
 const s=make();s.board['-2,0'].height=2;s.board['-1,0'].height=3;
 assert.equal(s.board['-1,-1'].height,0);assert(isWinningMove(s,0,0,'-1,0'));
 const win=applyMove(s,0,0,'-1,0');assert.equal(win.status,'ended');assert.equal(win.winner,0);assert.equal(win.reason,'height');assert.equal(win.phase,'ended');assert.equal(win.last.action,null);
 assert.throws(()=>applyBuild(win,0,'0,0'));
});
test('blocked opponent loses after construction',()=>{
 let s=make();for(const c of Object.values(s.board))c.roof=true;
 for(const id of s.positions.flat())s.board[id].roof=false;
 s.board['-1,0'].roof=false;
 s=applyMove(s,0,0,'-1,0');s=applyBuild(s,0,'-2,0');assert.equal(s.status,'ended');assert.equal(s.winner,0);assert.equal(s.reason,'blocked');
});
test('random complete matches terminate with valid occupancy, heights and roof placement',()=>{
 for(let i=0;i<80;i++){
  let s=make(i%2),n=0;
  while(s.status==='playing'){
   const f=[0,1].filter(f=>legalMoves(s,s.turn,f).length);assert(f.length);
   const figure=f[Math.floor(Math.random()*f.length)],moves=legalMoves(s,s.turn,figure);
   s=applyMove(s,s.turn,figure,moves[Math.floor(Math.random()*moves.length)]);
   if(s.status==='playing'){const b=legalBuilds(s);assert(b.length);s=applyBuild(s,s.turn,b[Math.floor(Math.random()*b.length)].target);}
   assert.equal(new Set(s.positions.flat()).size,s.positions.flat().length);assert.equal(s.positions.flat().length,s.eliminated?.length?2:4);assert(s.positions.flat().every(p=>!s.board[p].roof));assert(Object.values(s.board).every(c=>c.height>=0&&c.height<=3&&(!c.roof||c.height===3)));assert(++n<=77);
  }
  assert(s.winner===0||s.winner===1);
 }
});
