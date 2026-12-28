import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyPower,applyMove,applyBuild,legalPowerActions,legalMoves,legalBuilds,powerInfo,canCommit,commitTurn,DIRS} from '../public/rules.js';
import {forcedMovementPlan,hexDistance} from '../public/engine/forced-movement.js';
import {plantMushroom} from '../public/engine/mushrooms.js';
import {roomAction,createLobby,joinLobby,advanceRoom} from '../public/room-flow.js';
import {remotePawnMoves} from '../public/ui/remote-motion.js';
import {turnActions} from '../public/ui/turn-actions.js';
function make(gods,positions){
 const s=newGame(gods.map(god=>({name:god,god})),0,{manualCommit:true});
 Object.assign(s,{positions,status:'playing',phase:'move',placementCount:4});
 return s;
}
const cast=(s,figure=0)=>applyPower(s,0,figure,s.positions[0][figure],s.powerStates[0].powerId);
test('radial movement is symmetrical across all six axes and precisely one cell',()=>{
 for(const [q,r] of DIRS){
  const inner=q+','+r,outer=2*q+','+2*r;
  const s=make(['rusalka','leshy','witch','giant'],[['0,0'],[outer],[],[]]);
  assert.equal(hexDistance('0,0',outer),2);
  assert.equal(forcedMovementPlan(s,0,'0,0','pull',2)[0].to,inner);
  s.positions[1][0]=inner;
  assert.equal(forcedMovementPlan(s,0,'0,0','push',1)[0].to,outer);
  assert.equal(forcedMovementPlan(s,0,'0,0','pull',2).length,0);
 }
});
test('radial ties maximize simultaneous movement without overlapping or detours',()=>{
 const s=make(['rusalka','leshy','witch','giant'],[['0,0'],['2,0'],['1,1'],['-2,0']]);
 const after=cast(s);
 assert.deepEqual(after.positions,[['0,0'],['1,0'],['0,1'],['-1,0']]);
 assert.equal(new Set(after.positions.flat()).size,4);
 s.board['1,0'].roof=true;
 assert.deepEqual(forcedMovementPlan(s,0,'0,0','pull',2).map(p=>p.to),['-1,0','0,1']);
});
test('blocked landings, out-of-range pieces, neutral and possessed allies stay put',()=>{
 const s=make(['nochnitsa','leshy','witch'],[['0,0'],['1,0'],['0,-2'],['-1,0']]);
 assert.deepEqual(forcedMovementPlan(s,0,'0,0','push',1).map(p=>p.to),['2,0']);
 s.board['2,0'].height=2;assert.equal(forcedMovementPlan(s,0,'0,0','push',1).length,0);
 s.board['2,0'].height=0;s.effects.push({kind:'ward',target:'2,0',restrict:{move:'all'}});
 assert.equal(forcedMovementPlan(s,0,'0,0','push',1).length,0);
 s.pawnEffects.push({kind:'immunity',seat:1,figure:0});
 assert.equal(forcedMovementPlan(s,0,'0,0','push',1).length,0);
 s.pawnEffects=[];s.effects=[];
 s.pawnEffects.push({kind:'possession',seat:1,figure:0,controller:0});
 assert.equal(forcedMovementPlan(s,0,'0,0','push',1).length,0);
});
test('a forced climb never wins; mushrooms trigger and mandatory turn remains',()=>{
 const s=make(['rusalka','witch'],[['0,0','-2,0'],['2,0','0,-2']]);
 s.board['2,0'].height=2;s.board['1,0'].height=3;
 plantMushroom(s,0,'0,-1','boletus');
 const next=cast(s);
 assert.deepEqual(next.positions[1],['1,0','0,-1']);
 assert.equal(next.status,'playing');assert.equal(next.pendingWinner,undefined);
 assert(next.pawnEffects.some(e=>e.kind==='immunity'&&e.seat===1&&e.figure===1));
 assert(!canCommit(next));assert.equal(powerInfo(next,0).remaining,1);
});
test('radial token usable before and after moving, two uses, no illegal or no-op charges',()=>{
 let s=make(['rusalka','leshy'],[['-1,0','-2,0'],['1,0','0,-2']]);
 assert(turnActions(s,true,1).some(a=>a.powerId==='sirenCall'&&a.target==='-1,0'));
 assert.throws(()=>applyPower(s,0,0,'1,0','sirenCall'));
 s=cast(s);assert.equal(s.phase,'move');
 s=applyMove(s,0,0,'-1,1');
 assert.equal(s.phase,'build');
 const a=legalPowerActions(s).find(a=>a.target==='-1,1');
 if(a){s=cast(s);assert.equal(powerInfo(s,0).remaining,0);}
 else assert.throws(()=>cast(s));
 s=applyBuild(s,0,legalBuilds(s)[0].target);assert(canCommit(s));
 const blocked=make(['nochnitsa','leshy'],[['0,0','-2,0'],['2,0','0,-2']]);
 assert(!legalPowerActions(blocked).length);assert.throws(()=>cast(blocked));
});
test('one radial cast and stepwise room undo publish every displaced pawn',()=>{
 let f=createLobby('A',0);f=joinLobby(f,'B');f=roomAction(f,0,'select',{god:'rusalka'},0);f=roomAction(f,1,'select',{god:'nochnitsa'},0);
 f=roomAction(f,0,'ready',{value:true},0);f=roomAction(f,1,'ready',{value:true},0);f=advanceRoom(f,3001);
 for(const id of ['0,0','2,0','-2,0','0,-2'])f=roomAction(f,f.game.turn,'place',{target:id},3002);
 const before=structuredClone(f.game),a=legalPowerActions(before).find(a=>a.target==='0,0');assert(a);
 f=roomAction(f,0,'power',{figure:a.figure,target:a.target,powerId:a.powerId},3003);
 assert.equal(f.stats[0].powers,1);assert.equal(f.stats[0].moves,0);
 assert.equal(remotePawnMoves(before,f.game,1).length,2);
 const displaced=f.game;
 f=roomAction(f,0,'undo',{},3004);assert.deepEqual(f.game,before);assert.equal(f.stats[0].powers,0);
 assert.equal(remotePawnMoves(displaced,f.game,1).length,2);
});
