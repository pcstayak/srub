import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CREATURES,newGame,applyPlacement,applyMove,applyBuild,applyPower,legalPowerActions,legalMoves,legalBuilds,effectsAt,powerInfo} from '../public/rules.js';
import {POWERS} from '../public/powers/catalog.js';
import {isBlockedByEffect} from '../public/engine/status-effects.js';
const players=[{name:'A',god:'domovoy'},{name:'B',god:'leshy'}];
function make(startSeat=0){
  let s=newGame(players,startSeat);
  for(const c of startSeat===0?['-2,0','2,0','-1,-1','1,1']:['2,0','-2,0','1,1','-1,-1'])s=applyPlacement(s,s.turn,c);
  return s;
}
test('power limits are independent and creature reassignment is data-only',()=>{
  const original=CREATURES.domovoy.powerId,oldWard=POWERS.obereg.maxUses,oldBurelom=POWERS.burelom.maxUses;
  try{
    POWERS.obereg.maxUses=1;POWERS.burelom.maxUses=3;
    let s=make();assert.equal(powerInfo(s,0).remaining,1);assert.equal(powerInfo(s,1).remaining,3);
    CREATURES.domovoy.powerId='burelom';let swapped=make();
    assert.equal(powerInfo(swapped,0).power.id,'burelom');assert.equal(powerInfo(swapped,0).remaining,3);
    assert.equal(powerInfo(s,0).power.id,'obereg','existing match retains its assigned power id');
  }finally{CREATURES.domovoy.powerId=original;POWERS.obereg.maxUses=oldWard;POWERS.burelom.maxUses=oldBurelom;}
});
test('Оберег targets existing unoccupied structures as an extra action, blocks both actions, and expires',()=>{
 let s=make();s.board['0,0'].height=1;
 s=applyMove(s,0,0,'-1,0');
 assert(legalPowerActions(s).some(a=>a.target==='0,0'&&a.powerId==='obereg'));
 assert(legalBuilds(s).some(a=>a.target==='0,0'&&!a.powerId));
 assert(!legalPowerActions(s).some(a=>a.target==='-2,0'&&a.powerId==='obereg'));
 assert.throws(()=>applyBuild(s,0,'0,0','burelom'));assert.equal(powerInfo(s,0).remaining,2);
 s=applyPower(s,0,0,'0,0','obereg');s=applyBuild(s,0,'-2,0');
 assert.equal(s.board['0,0'].height,1);assert.equal(powerInfo(s,0).remaining,1);assert(effectsAt(s,'0,0').length);
 for(const seat of [0,1])for(const op of ['move','build'])assert(isBlockedByEffect(s,seat,'0,0',op));
 assert.equal(s.last.action.kind,'build');
 s.positions[1][0]='1,0';assert(!legalMoves(s,1,0).includes('0,0'));
 s=applyMove(s,1,0,'1,-1');assert(!legalBuilds(s).some(a=>a.target==='0,0'));
 s=applyBuild(s,1,'1,0');assert.equal(s.turn,0);assert.equal(effectsAt(s,'0,0').length,0);
 assert(legalMoves(s,0,0).includes('0,0'));
});
test('Оберег also protects a finished house from victory or destruction, but not ruins or occupied structures',()=>{
 for(const height of [1,2,3]){
   let s=make();s.positions[1][0]='1,0';s.board['1,0'].height=height-1;s.board['0,0'].height=height;
   s=applyMove(s,0,0,'-1,0');s=applyPower(s,0,0,'0,0','obereg');s=applyBuild(s,0,'-2,0');
   assert.equal(s.board['0,0'].height,height);assert(!s.board['0,0'].roof);
   assert(!legalMoves(s,1,0).includes('0,0'));assert.throws(()=>applyMove(s,1,0,'0,0'));
 }
 let s=make();s.board['0,0'].height=3;s.board['0,0'].roof=true;
 s.board['-1,-1'].height=1;s=applyMove(s,0,0,'-1,0');
 assert(!legalBuilds(s).some(a=>a.target==='0,0'||a.target==='-1,-1'));
});
test('Бурелом is an extra action without adding a floor; both movement and construction blocked until next owner turn',()=>{
 let s=make(1);
 s=applyMove(s,1,0,'1,0');assert(legalPowerActions(s).some(a=>a.target==='0,0'&&a.powerId==='burelom'));s=applyPower(s,1,0,'0,0','burelom');s=applyBuild(s,1,'2,0');
 assert.equal(s.board['0,0'].height,0);assert.equal(s.last.action.kind,'build');assert.equal(powerInfo(s,1).remaining,1);assert.equal(effectsAt(s,'0,0')[0].kind,'windfall');
 assert(isBlockedByEffect(s,0,'0,0','move'));assert(isBlockedByEffect(s,0,'0,0','build'));
 // Start adjacent to the windfall and show it cannot be entered.
 s.positions[0][0]='-1,0';assert(!legalMoves(s,0,0).includes('0,0'));
 s=applyMove(s,0,0,'-1,1');assert(!legalBuilds(s).some(a=>a.target==='0,0'));s=applyBuild(s,0,'-1,0');
 assert.equal(effectsAt(s,'0,0').length,0);assert.equal(s.turn,1);assert(legalMoves(s,1,0).includes('0,0'));
});
test('Бурелом only targets unoccupied ground, twice; normal actions remain available when exhausted',()=>{
 let s=make(1);s.board['0,0'].height=1;s=applyMove(s,1,0,'1,0');
 assert(!legalPowerActions(s).some(a=>a.target==='0,0'&&a.powerId==='burelom'));
 assert(!legalPowerActions(s).some(a=>a.target==='1,1'&&a.powerId==='burelom'));
 s=applyPower(s,1,0,'2,0','burelom');s=applyBuild(s,1,'2,-1');assert.equal(powerInfo(s,1).remaining,1);
 s=applyMove(s,0,0,'-1,0');s=applyBuild(s,0,'-2,0');
 s=applyMove(s,1,0,'1,-1');s=applyPower(s,1,0,'1,0','burelom');s=applyBuild(s,1,'2,-1');assert.equal(powerInfo(s,1).remaining,0);
 s=applyMove(s,0,0,'-1,1');s=applyBuild(s,0,'-1,0');
 s=applyMove(s,1,0,'1,0');assert.equal(legalPowerActions(s).length,0);assert(legalBuilds(s).some(a=>!a.powerId));
 assert.throws(()=>applyPower(s,1,0,'0,0','burelom'));assert.equal(powerInfo(s,1).remaining,0);
});
test('random play including powers preserves invariants and effects expire',()=>{
 for(let i=0;i<60;i++){
   let s=make(i%2),n=0;
   while(s.status==='playing'){
     const f=[0,1].filter(f=>legalMoves(s,s.turn,f).length);assert(f.length);
     const figure=f[Math.floor(Math.random()*f.length)],moves=legalMoves(s,s.turn,figure);
     s=applyMove(s,s.turn,figure,moves[Math.floor(Math.random()*moves.length)]);
     if(s.status==='playing'){
       const powers=legalPowerActions(s);if(powers.length&&Math.random()<.5){const p=powers[0];s=applyPower(s,s.turn,p.figure,p.target,p.powerId);}
       const b=legalBuilds(s);assert(b.length);const a=b[Math.floor(Math.random()*b.length)];
       s=applyBuild(s,s.turn,a.target,a.powerId??null);
     }
     assert(s.effects.every(e=>e.expiresAtTurn>s.turnNumber));assert(s.powerStates.every(p=>p.used>=0&&p.used<=2));
     assert.equal(new Set(s.positions.flat()).size,s.positions.flat().length);assert.equal(s.positions.flat().length,s.eliminated?.length?2:4);assert(s.positions.flat().every(p=>!s.board[p].roof));
     assert(Object.values(s.board).every(c=>c.height>=0&&c.height<=3&&(!c.roof||c.height===3)));assert(++n<=81);
   }
 }
});
