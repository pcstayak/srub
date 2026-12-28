import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyPower,applyMove,applyBuild,legalPowerActions,legalMoves,legalBuilds,finishMove,canCommit,commitTurn,powerInfo,applyResignation} from '../public/rules.js';
import {basePowerInfo} from '../public/engine/power-engine.js';
import {plantMushroom} from '../public/engine/mushrooms.js';
import {isBlockedByEffect} from '../public/engine/status-effects.js';
import {roomAction,createLobby,joinLobby,advanceRoom} from '../public/room-flow.js';
import {turnActions} from '../public/ui/turn-actions.js';
import {unlockCharacter,winReward,initialProgress} from '../public/creatures/progression.js';
function make(gods,positions){
 const s=newGame(gods.map(god=>({name:god,god})),0,{manualCommit:true});
 Object.assign(s,{positions,status:'playing',phase:'move',placementCount:4});
 return s;
}
const use=(s,target,id,figure=0)=>applyPower(s,0,figure,target,id);
test('Mara chooses a particular neighboring pawn, then uses and charges only its patron’s token',()=>{
 let s=make(['mara','leshy','leshy','domovoy'],[['0,0'],['1,0'],['0,1'],['-2,0']]);
 assert.deepEqual(new Set(turnActions(s,true).filter(a=>a.sourcePower).map(a=>a.target)),new Set(['1,0','0,1']));
 assert.throws(()=>use(s,'-2,0','mimic'));
 s=use(s,'0,1','mimic');
 assert.equal(s.borrowedPower.sourceSeat,2);assert.equal(s.borrowedPower.pending,true);
 assert.equal(basePowerInfo(s,2).remaining,2);assert.equal(basePowerInfo(s,1).remaining,2);
 assert.equal(powerInfo(s,0).power.id,'burelom');
 assert.throws(()=>applyMove(s,0,0,'-1,0'));
 const a=legalPowerActions(s).find(a=>a.target==='-1,0');assert(a);
 s=use(s,a.target,'burelom');
 assert.equal(basePowerInfo(s,1).remaining,2);assert.equal(basePowerInfo(s,2).remaining,1);
 assert.equal(powerInfo(s,0).power.id,'mimic');assert.equal(powerInfo(s,0).remaining,0);
 assert.equal(s.effects[0].owner,0);assert.equal(s.effects[0].kind,'windfall');assert(!s.borrowedPower);
 assert.equal(legalPowerActions(s).length,0);
});
test('mimic source is blocked by immunity, depleted tokens, and another mimic',()=>{
 let s=make(['mara','leshy','mara','witch'],[['0,0'],['1,0'],['0,1'],['-2,0']]);
 s.pawnEffects.push({kind:'immunity',seat:1,figure:0});
 assert.equal(legalPowerActions(s).length,0);
 s.pawnEffects=[];s.powerStates[1].used=2;
 assert.equal(legalPowerActions(s).length,0);
});
test('borrowing wolf and giant grants the same passive behavior to the casting doll for the turn only',()=>{
 let s=make(['mara','wolf'],[['0,0','-2,0'],['1,0','2,0']]);
 s=use(s,'1,0','mimic');assert.equal(powerInfo(s,0).power.id,'wolfStride');assert(!legalMoves(s,0,1).length);
 s=applyMove(s,0,0,'-1,0');assert.equal(s.phase,'move');assert(!legalMoves(s,0,0).includes('0,0'));
 s=finishMove(s,0);s=applyBuild(s,0,legalBuilds(s)[0].target);s=commitTurn(s,0);
 assert(!s.borrowedPower);assert.equal(basePowerInfo(s,1).used,0);assert.equal(powerInfo(s,0).power.id,'mimic');
 let g=make(['mara','giant'],[['0,0','-2,0'],['1,0','2,0']]);
 g=use(g,'1,0','mimic');g=applyMove(g,0,0,'-1,0');const a=legalBuilds(g)[0];g=applyBuild(g,0,a.target);
 assert(canCommit(g));assert.equal(g.phase,'build');assert(!legalBuilds(g).some(b=>b.target===a.target));
});
test('source selection and actual use can be undone individually, restoring the victim token',()=>{
 let f=createLobby('A',0);f=joinLobby(f,'B');f=roomAction(f,0,'select',{god:'mara'},0);f=roomAction(f,1,'select',{god:'leshy'},0);
 f=roomAction(f,0,'ready',{value:true},0);f=roomAction(f,1,'ready',{value:true},0);f=advanceRoom(f,3001);
 for(const target of ['0,0','1,0','-2,0','2,0'])f=roomAction(f,f.game.turn,'place',{target},3002);
 const initial=f.game;
 f=roomAction(f,0,'power',{figure:0,target:'1,0',powerId:'mimic'},3003);
 assert.equal(f.stats[0].powers,0);const chosen=f.game;
 const a=legalPowerActions(f.game)[0];
 f=roomAction(f,0,'power',{figure:a.figure,target:a.target,powerId:a.powerId},3004);
 assert.equal(f.stats[0].powers,1);assert.equal(basePowerInfo(f.game,1).remaining,1);
 f=roomAction(f,0,'undo',{},3005);assert.deepEqual(f.game,chosen);assert.equal(basePowerInfo(f.game,1).remaining,2);
 f=roomAction(f,0,'undo',{},3006);assert.deepEqual(f.game,initial);
});
test('Vodyanoi places at most two permanent pools, then teleports as one move and must build',()=>{
 let s=make(['vodyanoi','leshy'],[['0,0','-2,0'],['2,0','0,-2']]);
 s=use(s,'-1,0','water');
 s=use(s,'0,1','water');
 assert.equal(powerInfo(s,0).remaining,0);assert(s.effects.every(e=>e.expiresAtTurn===null&&e.expiresOnSeat===null));
 assert(!legalPowerActions(s).length);
 // Place pools nonadjacent from two different caster pawns for a genuine shortcut.
 let p=make(['vodyanoi','leshy'],[['-2,0','2,0'],['0,-2','0,2']]);
 p=use(p,'-1,0','water',0);p=use(p,'1,0','water',1);
 assert(legalMoves(p,0,0).includes('-1,0'));assert(!legalMoves(p,0,0).includes('1,0'));
 p=applyMove(p,0,0,'-1,0');assert.equal(p.positions[0][0],'1,0');assert.equal(p.pendingMove.move,'1,0');assert.equal(p.phase,'build');assert(!canCommit(p));assert.equal(p.pendingMove.path.length,2);assert.deepEqual(p.pendingMove.trail,['-2,0','-1,0','1,0']);
 assert(!legalBuilds(p).some(a=>a.target==='1,0'));assert(legalBuilds(p).some(a=>a.target==='1,-1'));assert(!legalBuilds(p).some(a=>a.target==='-2,0'));
 p=applyBuild(p,0,legalBuilds(p)[0].target);p=commitTurn(p,0);
 assert.equal(p.effects.filter(e=>e.kind==='water').length,2);
 assert(isBlockedByEffect(p,1,'-1,0','move',{seat:1,figure:0}));
 assert(isBlockedByEffect(p,0,'-1,0','build',{seat:0,figure:0}));
});
test('protected opponents can enter and build on permanent pool tiles but cannot teleport',()=>{
 let s=make(['vodyanoi','healer'],[['-2,0','2,0'],['0,-1','0,2']]);
 s=use(s,'-1,0','water',0);s=use(s,'1,0','water',1);
 s.turn=1;s.turnNumber=2;
 assert(!legalMoves(s,1,0).includes('-1,0'));
 plantMushroom(s,1,'0,-1','boletus');
 assert(legalMoves(s,1,0).includes('-1,0'));
 assert(!isBlockedByEffect(s,1,'-1,0','build',{seat:1,figure:0}));
 s.positions[1][0]='-1,0';
 assert(!legalMoves(s,1,0).includes('1,0'));
});
test('water persists after planter elimination and stolen pool belongs to the caster',()=>{
 let s=make(['mara','vodyanoi','giant'],[['0,0'],['1,0'],['2,-2'],['-2,0']]);
 s=use(s,'1,0','mimic');s=use(s,'-1,0','water');
 assert.equal(s.effects[0].owner,0);assert.equal(basePowerInfo(s,1).remaining,1);
 s=applyResignation(s,0);assert.equal(s.effects.filter(e=>e.kind==='water').length,1);
});
test('new patrons are gated through their own water branches, not new starters',()=>{
 let p=initialProgress();p=winReward(p,'domovoy');p=unlockCharacter(p,'healer');p=winReward(p,'healer');p=unlockCharacter(p,'rusalka');p=winReward(p,'rusalka');p=unlockCharacter(p,'vodyanoi');assert(p.unlocked.includes('vodyanoi'));
 p=winReward(p,'leshy');p=unlockCharacter(p,'witch');p=winReward(p,'witch');p=unlockCharacter(p,'nochnitsa');p=winReward(p,'nochnitsa');p=unlockCharacter(p,'mara');assert(p.unlocked.includes('mara'));
});

test('Mara can borrow an extra move after stepping adjacent, or extra build after the first build',()=>{
 let s=make(['mara','wolf'],[['-1,0','-2,0'],['1,0','2,0']]);
 s=applyMove(s,0,0,'0,0');assert.equal(s.phase,'build');
 s=use(s,'1,0','mimic');assert.equal(s.phase,'move');assert(!legalMoves(s,0,0).includes('-1,0'));
 s=applyMove(s,0,0,legalMoves(s,0,0)[0]);assert.equal(s.phase,'build');
 let g=make(['mara','giant'],[['-1,0','-2,0'],['1,0','2,0']]);
 g=applyMove(g,0,0,'0,0');const a=legalBuilds(g)[0];g=applyBuild(g,0,a.target);assert.equal(g.phase,'commit');
 g=use(g,'1,0','mimic');assert.equal(g.phase,'build');assert(!legalBuilds(g).some(b=>b.target===a.target));
});
