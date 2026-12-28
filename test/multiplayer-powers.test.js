import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyPlacement,legalMoves,legalBuilds,applyMove,applyBuild,applyPower,legalPowerActions,applyResignation,finishMove,commitTurn,canCommit,controlledPawns,powerInfo,occupiedBy} from '../public/rules.js';
import {plantMushroom,consumeMushroom} from '../public/engine/mushrooms.js';
import {createLobby,joinLobby,advanceRoom,roomAction} from '../public/room-flow.js';
import {isBlockedByEffect} from '../public/engine/status-effects.js';
const roster=['domovoy','leshy','wolf','giant'];
function make(ids,start=0){
 let s=newGame(ids.map(god=>({name:god,god})),start,{manualCommit:true});
 for(const target of ['-2,0','2,0','-1,-1','1,1'])s=applyPlacement(s,s.turn,target);
 return s;
}
function build(s,seat=s.turn){const a=legalBuilds(s,seat).find(a=>!a.powerId);return applyBuild(s,seat,a.target);}
test('three players have one pawn each and a shared charcoal pawn; four players one each',()=>{
 let s=make(roster.slice(0,3),1);
 assert.deepEqual(s.positions.map(a=>a.length),[1,1,1,1]);assert.equal(s.turn,1);
 assert.deepEqual(occupiedBy(s,'1,1'),{seat:3,figure:0});
 const shared=controlledPawns(s,1).find(p=>p.actionFigure===2);assert.equal(shared.id,'1,1');
 s=applyMove(s,1,2,legalMoves(s,1,2)[0]);s=build(s);s=commitTurn(s,1);
 assert.equal(s.turn,2);assert(controlledPawns(s,2).some(p=>p.actionFigure===2));
 assert.deepEqual(make(roster).positions.map(a=>a.length),[1,1,1,1]);
});
test('the shared pawn uses the controller’s power, including a second move',()=>{
 let s=make(['domovoy','leshy','wolf'],2);
 s=applyMove(s,2,2,legalMoves(s,2,2)[0]);assert.equal(s.phase,'move');
 assert.equal(s.pendingMove.pawnSeat,3);assert.equal(legalMoves(s,2,0).length,0);
 s=applyMove(s,2,2,legalMoves(s,2,2)[0]);assert.equal(s.pendingMove.path.length,3);assert.equal(s.phase,'build');
});
test('wolf may stop after one move or move again with same pawn, without revisiting',()=>{
 let s=make(['wolf','domovoy']);let m=applyMove(s,0,0,legalMoves(s,0,0)[0]);
 assert.equal(m.phase,'move');assert.equal(legalMoves(m,0,1).length,0);assert(!legalMoves(m,0,0).includes(m.pendingMove.from));assert.throws(()=>applyMove(m,0,0,m.pendingMove.from));
 assert.equal(finishMove(m,0).phase,'build');
 let second=applyMove(m,0,0,legalMoves(m,0,0)[0]);assert.equal(second.phase,'build');assert.equal(second.pendingMove.path.length,3);
});
test('giant may build twice on different targets, or commit after one',()=>{
 let s=make(['giant','domovoy']);s=applyMove(s,0,0,legalMoves(s,0,0)[0]);
 const a=legalBuilds(s).find(a=>!a.powerId);s=applyBuild(s,0,a.target);
 assert(canCommit(s,0));assert.equal(s.phase,'build');
 assert(!legalBuilds(s).some(b=>b.target===a.target));assert.throws(()=>applyBuild(s,0,a.target));const b=legalBuilds(s)[0];s=applyBuild(s,0,b.target);assert.equal(s.board[a.target].height,1);assert.equal(s.board[b.target].height,1);assert.equal(s.phase,'commit');
 assert.equal(commitTurn(s,0).turn,1);
});
test('porcini can be planted beneath a pawn; immunity ignores movement and build restrictions through next owner turn',()=>{
 let s=make(['healer','leshy']);s=applyMove(s,0,0,legalMoves(s,0,0)[0]);
 const p=s.pendingMove.move;assert(legalPowerActions(s).some(a=>a.target===p&&a.powerId==='boletus'));
 s=applyPower(s,0,0,p,'boletus');s=build(s);assert.equal(powerInfo(s,0).remaining,1);
 assert.equal(s.effects.filter(e=>e.kind==='boletus').length,0);assert.equal(s.pawnEffects[0].kind,'immunity');
 s.effects.push({kind:'ward',target:'0,0',restrict:{move:'all',build:'all'},expiresAtTurn:null});
 assert(!isBlockedByEffect(s,0,'0,0','move',{seat:0,figure:0}));assert(!isBlockedByEffect(s,0,'0,0','build',{seat:0,figure:0}));
 assert(isBlockedByEffect(s,0,'0,0','move',{seat:0,figure:1}));
 s=commitTurn(s,0);s=applyMove(s,1,0,legalMoves(s,1,0)[0]);s=build(s);s=commitTurn(s,1);
 assert.equal(s.pawnEffects.length,1);s=applyMove(s,0,0,legalMoves(s,0,0)[0]);s=build(s);s=commitTurn(s,0);assert.equal(s.pawnEffects.length,0);
});
test('fly agaric can be consumed before expiry, then gives opponent control for exactly one turn',()=>{
 let s=make(['witch','leshy']);plantMushroom(s,0,'0,0','amanita');assert.equal(s.effects[0].kind,'amanita');
 consumeMushroom(s,{seat:0,figure:0},'0,0',0);assert.equal(s.effects.length,0);
 assert.equal(s.pawnEffects[0].controller,1);assert(!controlledPawns(s,0).some(p=>p.figure===0));
 assert(controlledPawns(s,1).some(p=>p.seat===0&&p.figure===0));
 s=applyMove(s,0,1,legalMoves(s,0,1)[0]);s=build(s);s=commitTurn(s,0);
 const possessed=controlledPawns(s,1).find(p=>p.seat===0);s=applyMove(s,1,possessed.actionFigure,legalMoves(s,1,possessed.actionFigure)[0]);
 s=build(s);s=commitTurn(s,1);assert.equal(s.pawnEffects.length,0);assert.equal(s.turn,0);
});
test('four-player resignation removes only that seat, then the game continues to last player',()=>{
 let s=make(roster);s=applyResignation(s,1);assert.deepEqual(s.positions[1],[]);assert.equal(s.status,'playing');
 s=applyResignation(s,0);assert.equal(s.turn,2);s=applyResignation(s,3);assert.equal(s.winner,2);assert.equal(s.status,'ended');
});
test('three and four player rooms require all seats; duplicate faction and unauthorized actions rejected',()=>{
 for(const capacity of [3,4]){
  let f=createLobby('A',0,{capacity});
  for(let i=1;i<capacity;i++)f=joinLobby(f,'Player '+i);
  assert.throws(()=>joinLobby(f,'Extra'));
  for(let i=0;i<capacity;i++)f=roomAction(f,i,'select',{god:roster[i]},0);
  for(let i=0;i<capacity;i++)f=roomAction(f,i,'ready',{value:true},0);
  f=advanceRoom(f,3001);assert.equal(f.game.players.length,capacity);assert.equal(f.game.status,'placing');
  for(const target of ['-2,0','2,0','-1,-1','1,1'])f=roomAction(f,f.game.turn,'place',{target},3002);
  const seat=f.game.turn,move=legalMoves(f.game,seat,0)[0],before=structuredClone(f.game);
  f=roomAction(f,seat,'move',{figure:0,move},3003);const moved=structuredClone(f.game);
  const a=legalBuilds(f.game).find(a=>!a.powerId);f=roomAction(f,seat,'build',{target:a.target},3004);
  f=roomAction(f,seat,'undo',{},3005);assert.deepEqual(f.game,moved);
  f=roomAction(f,seat,'undo',{},3006);assert.deepEqual(f.game,before);assert.equal(f.stats[seat].moves,0);
 }
});

test('random 2–4 player matches with every new power terminate without illegal occupancy',()=>{
 const gods=['wolf','giant','healer','witch','domovoy','leshy','rusalka','nochnitsa','mara','vodyanoi'];
 for(let i=0;i<36;i++){
  const n=2+i%3,ids=Array.from({length:n},(_,j)=>gods[(i+j)%gods.length]);
  let s=make(ids,i%n),turns=0;
  while(s.status==='playing'){
   const actor=s.turn;
   let choices=controlledPawns(s,actor).filter(p=>legalMoves(s,actor,p.actionFigure).length);
   let tokens=legalPowerActions(s);if(tokens.length&&(!choices.length||turns%3===0)){const a=tokens[0];s=applyPower(s,actor,a.figure,a.target,a.powerId);if(s.borrowedPower?.pending){const b=legalPowerActions(s)[0];assert(b);s=applyPower(s,actor,b.figure,b.target,b.powerId);}choices=controlledPawns(s,actor).filter(p=>legalMoves(s,actor,p.actionFigure).length);}
   assert(choices.length);
   const chosen=choices[(i+turns)%choices.length],moves=legalMoves(s,actor,chosen.actionFigure);
   s=applyMove(s,actor,chosen.actionFigure,moves[(i+turns)%moves.length]);
   if(s.phase==='move'){
    const extra=legalMoves(s,actor,chosen.actionFigure);
    s=extra.length&&turns%2===0?applyMove(s,actor,chosen.actionFigure,extra[0]):finishMove(s,actor);
   }
   if(s.phase==='build'){
    tokens=legalPowerActions(s).filter(a=>a.sourcePower!=='wolfStride');if(tokens.length&&turns%2===0){const a=tokens[0];s=applyPower(s,actor,a.figure,a.target,a.powerId);if(s.borrowedPower?.pending){const b=legalPowerActions(s)[0];assert(b);s=applyPower(s,actor,b.figure,b.target,b.powerId);}}
    const actions=legalBuilds(s);assert(actions.length);
    const action=actions[(i+turns)%actions.length];s=applyBuild(s,actor,action.target);
    if(s.phase==='build'&&turns%2===0)s=build(s,actor);
   }
   assert(canCommit(s,actor));tokens=legalPowerActions(s).filter(a=>!a.passive);if(tokens.length&&turns%3===1){const a=tokens[0];s=applyPower(s,actor,a.figure,a.target,a.powerId);if(s.borrowedPower?.pending){const b=legalPowerActions(s)[0];assert(b);s=applyPower(s,actor,b.figure,b.target,b.powerId);}}s=commitTurn(s,actor);
   assert.equal(new Set(s.positions.flat()).size,s.positions.flat().length);
   assert(s.positions.flat().every(p=>!s.board[p].roof));
   assert(++turns<120);
  }
  assert(s.winner>=0&&s.winner<n);
 }
});

test('four-player victim skips until the planter takes their one turn, not the next opponent',()=>{
 let s=make(['witch','domovoy','leshy','giant']);
 s=applyMove(s,0,0,legalMoves(s,0,0)[0]);
 plantMushroom(s,0,s.positions[1][0],'amanita');
 assert.equal(s.pawnEffects[0].controller,0);
 s=build(s);s=commitTurn(s,0);assert.equal(s.turn,2);assert.deepEqual(s.skipped,[1]);assert(!s.eliminated.includes(1));
 assert(!controlledPawns(s,2).some(p=>p.seat===1));
 for(const seat of [2,3]){
   s=applyMove(s,seat,0,legalMoves(s,seat,0)[0]);s=build(s);s=commitTurn(s,seat);
 }
 assert.equal(s.turn,0);
 const ref=controlledPawns(s,0).find(p=>p.seat===1);assert(ref);
 s=applyMove(s,0,ref.actionFigure,legalMoves(s,0,ref.actionFigure)[0]);s=build(s);s=commitTurn(s,0);
 assert.equal(s.pawnEffects.filter(e=>e.kind==='possession').length,0);assert.equal(s.turn,1);
 assert(controlledPawns(s,1).some(p=>p.seat===1));
});

test('three-player mushroom grants exclusive control to its planter, including the shared pawn',()=>{
 let s=make(['domovoy','leshy','witch']);
 plantMushroom(s,2,'0,0','amanita');
 consumeMushroom(s,{seat:0,figure:0},'0,0',0);
 assert.equal(s.pawnEffects[0].controller,2);
 assert(!controlledPawns(s,1).some(p=>p.seat===0));assert(controlledPawns(s,2).some(p=>p.seat===0));
 plantMushroom(s,2,s.positions[3][0],'amanita');
 assert.equal(s.pawnEffects.find(e=>e.seat===3).controller,2);
 assert(!controlledPawns(s,0).some(p=>p.seat===3));assert(controlledPawns(s,2).some(p=>p.seat===3));
});

test('multiplayer self-planted mushrooms do not transfer control to another player, and eliminated planters cannot possess',()=>{
 let s=make(['witch','domovoy','leshy','giant']);
 plantMushroom(s,0,s.positions[0][0],'amanita');
 assert(controlledPawns(s,0).some(p=>p.seat===0));assert.equal(s.pawnEffects[0].controller,0);
 plantMushroom(s,0,'0,0','amanita');
 s=applyResignation(s,0);
 consumeMushroom(s,{seat:2,figure:0},'0,0',2);
 assert.equal(s.effects.length,0);assert.equal(s.pawnEffects.length,0);assert(controlledPawns(s,2).some(p=>p.seat===2));
});

test('out-of-turn elimination is preserved across draft reversal, without resurrecting a pawn',()=>{
 let f=createLobby('A',0,{capacity:4});
 for(let i=1;i<4;i++)f=joinLobby(f,'Player '+i);
 for(let i=0;i<4;i++)f=roomAction(f,i,'select',{god:roster[i]},0);
 for(let i=0;i<4;i++)f=roomAction(f,i,'ready',{value:true},0);
 f=advanceRoom(f,3001);
 for(const target of ['-2,0','2,0','-1,-1','1,1'])f=roomAction(f,f.game.turn,'place',{target},3002);
 const before=f.game.positions[0][0];
 f=roomAction(f,0,'move',{figure:0,move:legalMoves(f.game,0,0)[0]},3003);
 f=roomAction(f,2,'resign',{},3004);assert.equal(f.game.eliminated[0],2);
 f=roomAction(f,0,'undo',{},3005);assert.equal(f.game.positions[0][0],before);assert.deepEqual(f.game.positions[2],[]);assert(f.game.eliminated.includes(2));
});

test('shared charcoal can enter a completed house but cannot win by height, only own dolls can',()=>{
 let s=make(['domovoy','leshy','giant']);
 const from=s.positions[3][0],goal=legalMoves(s,0,2)[0];
 s.board[from].height=2;s.board[goal].height=3;
 assert(legalMoves(s,0,2).includes(goal));
 s=applyMove(s,0,2,goal);
 assert.equal(s.pendingWinner,undefined);assert.equal(s.phase,'build');assert.equal(s.positions[3][0],goal);
 s=build(s);s=commitTurn(s,0);assert.notEqual(s.status,'ended');
});
test('a temporarily possessed opponent doll cannot win by climbing into a house',()=>{
 let s=make(['witch','leshy','giant','wolf']);
 const from=s.positions[1][0];
 plantMushroom(s,0,from,'amanita');
 const pawn=controlledPawns(s,0).find(p=>p.seat===1),goal=legalMoves(s,0,pawn.actionFigure)[0];
 s.board[from].height=2;s.board[goal].height=3;
 s=applyMove(s,0,pawn.actionFigure,goal);
 assert.equal(s.pendingWinner,undefined);assert.equal(s.phase,'build');
});
