import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyPlacement,applyMove,applyBuild,applyPower,legalMoves,legalBuilds,legalPowerActions,canCommit,commitTurn,effectsAt,powerInfo,controlledPawns,finishMove} from '../public/rules.js';
import {createLobby,joinLobby,advanceRoom,roomAction,availableCharacters} from '../public/room-flow.js';
import {turnActions,targetingModel,targetIntent} from '../public/ui/turn-actions.js';
import {pawnTurnControlModel} from '../public/ui/pawn-turn-controls.js';

function make(ids){
 let s=newGame(ids.map(god=>({name:god,god})),0,{manualCommit:true});
 for(const id of ['-2,0','2,0','-1,-1','1,1'])s=applyPlacement(s,s.turn,id);
 return s;
}
function complete(s){
 const seat=s.turn,p=controlledPawns(s,seat).find(p=>legalMoves(s,seat,p.actionFigure).length);
 s=applyMove(s,seat,p.actionFigure,legalMoves(s,seat,p.actionFigure)[0]);
 if(s.phase==='move')s=finishMove(s,seat);
 if(s.phase==='build')s=applyBuild(s,seat,legalBuilds(s)[0].target);
 return commitTurn(s,seat);
}
test('tokens are extra actions before move, after move, and after construction; both core actions remain mandatory',()=>{
 let s=make(['leshy','domovoy']);
 const a=legalPowerActions(s).find(a=>a.target==='-2,1');assert(a);
 const intent=targetIntent(targetingModel(turnActions(s,true),'burelom').targets,a.target);
 assert.equal(intent.action.op,'power');
 s=applyPower(s,0,a.figure,a.target,a.powerId);
 assert.equal(s.phase,'move');assert.equal(canCommit(s),false);
 assert.equal(pawnTurnControlModel(s,s,0,true,1).undoEnabled,true);
 assert.throws(()=>commitTurn(s,0));
 s=applyMove(s,0,0,'-1,0');
 assert.equal(s.phase,'build');assert(legalPowerActions(s).length);assert.equal(canCommit(s),false);
 s=applyBuild(s,0,'-2,0');assert.equal(s.phase,'commit');assert(canCommit(s));
 const second=legalPowerActions(s).find(a=>a.target==='0,0');assert(second);
 s=applyPower(s,0,second.figure,second.target,second.powerId);
 assert.equal(powerInfo(s,0).remaining,0);assert.equal(legalPowerActions(s).length,0);
 assert.equal(s.board['-2,0'].height,1);assert.equal(s.board['0,0'].height,0);
 s=commitTurn(s,0);assert.equal(s.turn,1);assert.equal(s.effects.length,2);
});
test('a token cannot seal the only legal construction cell',()=>{
 let s=make(['leshy','domovoy']);s=applyMove(s,0,0,'-1,0');
 for(const a of legalBuilds(s))if(a.target!=='0,0')Object.assign(s.board[a.target],{height:3,roof:true});
 assert.deepEqual(legalBuilds(s).map(a=>a.target),['0,0']);assert.equal(legalPowerActions(s).length,0);
 assert.throws(()=>applyPower(s,0,0,'0,0','burelom'));
});
test('both unconsumed mushrooms expire exactly at the next planter turn in all player counts',()=>{
 for(const [patron,power] of [['healer','boletus'],['witch','amanita']])for(const count of [2,3,4]){
  let s=make([patron,...['domovoy','leshy','giant'].slice(0,count-1)]);
  const a=legalPowerActions(s).find(a=>a.target==='-2,1');assert(a);
  s=applyPower(s,0,a.figure,a.target,power);
  // Avoid consuming the mushroom in the deterministic move/build sequence.
  s=applyMove(s,0,0,'-1,0');s=applyBuild(s,0,'-2,0');s=commitTurn(s,0);
  for(let i=1;i<count;i++){
    assert.equal(effectsAt(s,a.target).length,1);
    const seat=s.turn,ref=controlledPawns(s,seat).find(p=>legalMoves(s,seat,p.actionFigure).some(m=>m!==a.target));
    s=applyMove(s,seat,ref.actionFigure,legalMoves(s,seat,ref.actionFigure).find(m=>m!==a.target));
    s=applyBuild(s,seat,legalBuilds(s)[0].target);s=commitTurn(s,seat);
  }
  assert.equal(s.turn,0);assert.equal(effectsAt(s,a.target).length,0);
 }
});
test('room undo restores token stock, tile effects, and stats independently of movement/building',()=>{
 let f=createLobby('A',0);f=joinLobby(f,'B');f=roomAction(f,0,'select',{god:'leshy'},0);f=roomAction(f,1,'select',{god:'domovoy'},0);
 f=roomAction(f,0,'ready',{value:true},0);f=roomAction(f,1,'ready',{value:true},0);f=advanceRoom(f,3001);
 for(const id of ['-2,0','2,0','-1,-1','1,1'])f=roomAction(f,f.game.turn,'place',{target:id},3002);
 const before=structuredClone(f.game),a=legalPowerActions(f.game)[0];
 f=roomAction(f,0,'power',{figure:a.figure,target:a.target,powerId:a.powerId},3003);
 assert.equal(f.stats[0].powers,1);assert.equal(f.stats[0].builds,0);
 f=roomAction(f,0,'undo',{},3004);assert.deepEqual(f.game,before);assert.equal(f.stats[0].powers,0);
});
test('host can toggle unrestricted roster without granting profile unlocks; guests cannot',()=>{
 const p=id=>({id,unlocked:['domovoy','leshy'],water:{life:0,death:0}});
 let f=createLobby('A',0,{profile:p('A')});f=joinLobby(f,'B',p('B'));
 assert.equal(availableCharacters(f,0).length,10);
 f=roomAction(f,1,'select',{god:'witch'});f=roomAction(f,1,'ready',{value:true});
 assert.throws(()=>roomAction(f,1,'devCharacters',{value:false}));
 f=roomAction(f,0,'devCharacters',{value:false});
 assert.equal(f.players[1].god,null);assert.equal(f.players[1].ready,false);assert.equal(availableCharacters(f,1).length,2);
 assert.throws(()=>roomAction(f,1,'select',{god:'witch'}));
 f=roomAction(f,0,'devCharacters',{value:true});assert.equal(availableCharacters(f,1).length,10);
 assert.deepEqual(f.players[1].unlocked,['domovoy','leshy']);
});
