import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newGame,legalMoves,applyMove,legalBuilds,applyPower,moveBlockReason,legalMoveRoutes,applyMoveSequence} from '../public/rules.js';
import {turnActions} from '../public/ui/turn-actions.js';
import {createMovePreview} from '../public/ui/move-preview.js';
import {remotePawnMoves} from '../public/ui/remote-motion.js';
import {roomAction,createLobby,joinLobby,advanceRoom} from '../public/room-flow.js';
import {addEffect} from '../public/engine/status-effects.js';
import {plantMushroom} from '../public/engine/mushrooms.js';
import {forcedMovementPlan} from '../public/engine/forced-movement.js';
function start(gods=['vodyanoi','leshy'],positions=[['-2,0','2,0'],['0,-2','0,2']]){
 const s=newGame(gods.map(god=>({god,name:god})),0,{manualCommit:true});
 Object.assign(s,{status:'playing',phase:'move',positions,placementCount:4});return s;
}
const pool=(s,owner,target)=>addEffect(s,owner,target,{kind:'water',label:'Водоём',restrict:{move:'opponent',build:'all'}});
function pair(s,owner=0){pool(s,owner,'-1,0');pool(s,owner,'1,0');return s;}
test('unpaired pool is an ordinary landing; paired entry teleports immediately in either direction',()=>{
 let s=start();pool(s,0,'-1,0');
 assert.equal(applyMove(s,0,0,'-1,0').positions[0][0],'-1,0');
 pool(s,0,'1,0');
 const a=applyMove(s,0,0,'-1,0'),b=applyMove(s,0,1,'1,0');
 assert.equal(a.positions[0][0],'1,0');assert.equal(b.positions[0][1],'-1,0');
 assert.equal(a.phase,'build');assert.equal(a.pendingMove.path.length,2);
 assert(!legalMoves(s,0,0).includes('1,0'));assert.throws(()=>applyMove(s,0,0,'1,0'));
 // A pawn on an exit doesn't automatically bounce back.
 assert.equal(a.positions[0][0],'1,0');
});
test('occupied, ruined, too-high and effect-blocked exits make the entrance illegal',()=>{
 for(const block of ['occupied','ruin','height','ward']){
  const s=pair(start());
  if(block==='occupied')s.positions[1][0]='1,0';
  if(block==='ruin')s.board['1,0'].roof=true;
  if(block==='height')s.board['1,0'].height=2;
  if(block==='ward')addEffect(s,1,'1,0',{kind:'ward',restrict:{move:'all'}});
  assert(!legalMoves(s,0,0).includes('-1,0'),block);assert.throws(()=>applyMove(s,0,0,'-1,0'));
  assert.equal(moveBlockReason(s,0,0,'-1,0'),'Выход из водоёма недоступен.');
 }
});
test('all construction must be legal from the exit, not the entrance',()=>{
 const s=pair(start());
 for(const id of ['0,0','0,1','1,-1','1,1','2,-1'])s.board[id].roof=true;
 assert(!legalMoves(s,0,0).includes('-1,0'));
});
test('immune rival enters the pool without teleporting; entry and exit mushrooms are consumed by owner',()=>{
 const s=pair(start(['vodyanoi','healer'],[['-2,0','2,0'],['0,-1','0,2']]));
 s.turn=1;plantMushroom(s,1,'0,-1','boletus');
 const next=applyMove(s,1,0,'-1,0');assert.equal(next.positions[1][0],'-1,0');
 const a=pair(start());plantMushroom(a,1,'-1,0','boletus');plantMushroom(a,1,'1,0','amanita');
 const moved=applyMove(a,0,0,'-1,0');
 assert.equal(moved.positions[0][0],'1,0');assert(moved.pawnEffects.some(e=>e.kind==='immunity'));assert(!moved.pawnEffects.some(e=>e.kind==='possession'));
});
test('adjacent entrance is the UI target; preview, room state, undo and observer trail are atomic',()=>{
 let f=createLobby('A',0);f=joinLobby(f,'B');f=roomAction(f,0,'select',{god:'vodyanoi'},0);f=roomAction(f,1,'select',{god:'leshy'},0);
 f=roomAction(f,0,'ready',{value:true},0);f=roomAction(f,1,'ready',{value:true},0);f=advanceRoom(f,3001);
 for(const target of ['-2,0','0,-2','2,0','0,2'])f=roomAction(f,f.game.turn,'place',{target},3002);
 f=roomAction(f,0,'power',{figure:0,target:'-1,0',powerId:'water'},3003);
 f=roomAction(f,0,'power',{figure:1,target:'1,0',powerId:'water'},3004);
 const before=structuredClone(f.game),option=turnActions(before,true,0).find(a=>a.group==='move'&&a.target==='-1,0');
 assert(option);assert(!turnActions(before,true,0).some(a=>a.group==='move'&&a.target==='1,0'));
 const preview=createMovePreview(before,0,0,option.data.move,1,option.data.steps);assert(preview);
 f=roomAction(f,0,'move',option.data,3005);
 assert.deepEqual(f.game,preview.state);assert.equal(f.game.positions[0][0],'1,0');assert.equal(f.stats[0].moves,1);
 assert.deepEqual(remotePawnMoves(before,f.game,1)[0].path,['-2,0','-1,0','1,0']);
 const after=f.game;f=roomAction(f,0,'undo',{},3006);
 assert.deepEqual(f.game,before);assert.equal(f.stats[0].moves,0);assert.deepEqual(remotePawnMoves(after,f.game,1)[0].path,['1,0','-1,0','-2,0']);
});
test('shared pawn and stolen pools obey controller ownership; a forced entrance also teleports',()=>{
 const three=pair(start(['vodyanoi','leshy','domovoy'],[['-2,1'],['0,-2'],['0,2'],['-2,0']]));
 assert.equal(applyMove(three,0,2,'-1,0').positions[3][0],'1,0');
 const forced=pair(start(['nochnitsa','vodyanoi'],[['0,0','0,2'],['1,0','2,-2']]),1);
 // Push the victim from 1,0 into 2,0 and teleport to -1,0.
 forced.effects=forced.effects.filter(e=>e.target!=='1,0');pool(forced,1,'2,0');
 assert.deepEqual(forcedMovementPlan(forced,0,'0,0','push',1).map(m=>[m.entry,m.to]),[['2,0','-1,0']]);
 const moved=applyPower(forced,0,0,'0,0','nightCry');assert.equal(moved.positions[1][0],'-1,0');assert.equal(moved.phase,'move');
});
test('borrowed multi-move still counts a portal as one step and cannot revisit its entrance',()=>{
 const s=pair(start(['wolf','leshy']));
 const next=applyMove(s,0,0,'-1,0');assert.equal(next.phase,'move');assert.equal(next.pendingMove.path.length,2);
 assert(!legalMoves(next,0,0).includes('-1,0'));
 const route=legalMoveRoutes(s,0,0).find(r=>r.target==='1,-1'&&r.steps.length===2);
 assert(route);assert.equal(applyMoveSequence(s,0,0,route.target,route.steps).length,2);
});
