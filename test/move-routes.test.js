import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyPlacement,legalMoves,legalMoveRoutes,applyMove,applyMoveSequence,canCommit,moveBlockReason,legalBuilds} from '../public/rules.js';
import {roomAction,createLobby,joinLobby,advanceRoom} from '../public/room-flow.js';
import {turnActions,targetingModel,targetIntent} from '../public/ui/turn-actions.js';
import {createMovePreview,moveDisplayState} from '../public/ui/move-preview.js';
import {remotePawnMoves} from '../public/ui/remote-motion.js';
import {plantMushroom} from '../public/engine/mushrooms.js';
import {addEffect} from '../public/engine/status-effects.js';

function placed(gods=['wolf','domovoy']){
 let state=newGame(gods.map((god,i)=>({god,name:'Player '+i})),0,{manualCommit:true});
 for(const id of ['-2,0','2,0','-1,-1','1,1'])state=applyPlacement(state,state.turn,id);
 return state;
}
function routes(state,figure=0){return new Map(legalMoveRoutes(state,state.turn,figure).map(r=>[r.target,r]));}

test('wolf shows every reachable endpoint once, preferring a legal direct step and stable shortest route',()=>{
 const s=placed(),before=structuredClone(s),options=routes(s);
 assert.deepEqual(options.get('-1,0').steps,['-1,0']);
 assert.deepEqual(options.get('0,0').steps,['-1,0','0,0']);
 assert.deepEqual(options.get('-1,1').steps,['-1,0','-1,1']);
 assert(!options.has('-2,0'));assert(!options.has('-1,-1'));assert(!options.has('2,0'));
 assert.equal(moveBlockReason(s,0,0,'0,0'),null);
 // Independently enumerate all legal one and two-step sequences.
 const reachable=new Set(legalMoves(s,0,0));
 for(const first of legalMoves(s,0,0))for(const second of legalMoves(applyMove(s,0,0,first),0,0))reachable.add(second);
 assert.deepEqual(new Set(options.keys()),reachable);assert.deepEqual(s,before);
 const moved=applyMove(s,0,0,'-1,0');
 assert([...routes(moved).values()].every(r=>r.steps.length===1));
 assert(!routes(moved).has('-2,0'));assert.equal(routes(moved,1).size,0);
});
test('normal patrons cannot move two steps and wolf cannot skip through invalid hexes',()=>{
 let s=placed(['domovoy','wolf']);
 assert.equal(routes(s).size,legalMoves(s,0,0).length);assert(!routes(s).has('0,0'));
 assert.throws(()=>applyMoveSequence(s,0,0,'0,0',['-1,0','0,0']));
 s=placed();s.board['-1,0'].height=2;
 assert(!routes(s).has('0,0'));assert.throws(()=>applyMoveSequence(s,0,0,'0,0',['-1,0','0,0']));
 s.board['-1,0'].height=0;addEffect(s,1,'-1,0',{kind:'ward',restrict:{move:'all',build:'all'}});
 assert(!routes(s).has('0,0'));
 assert(!routes(s).has('-1,0'));
 assert(routes(s).has('-1,1'),'alternative route still exists');
});
test('two-step routes consume intermediate mushrooms and cannot continue if control is lost',()=>{
 const s=placed();
 plantMushroom(s,1,'-1,0','boletus');addEffect(s,1,'0,0',{kind:'ward',restrict:{move:'all',build:'all'}});
 const route=routes(s).get('0,0');assert(route);
 const snapshots=applyMoveSequence(s,0,0,route.target,route.steps);
 assert.equal(snapshots.length,2);assert.equal(snapshots[0].pawnEffects[0].kind,'immunity');
 assert.equal(snapshots[1].positions[0][0],'0,0');assert.equal(snapshots[1].effects.some(e=>e.kind==='boletus'),false);
 assert(legalBuilds(snapshots[1]).length);
 const possession=placed();plantMushroom(possession,1,'-1,0','amanita');
 assert(routes(possession).has('-1,0'));assert(!routes(possession).has('0,0'));
 assert.throws(()=>applyMoveSequence(possession,0,0,'0,0',['-1,0','0,0']));
});
test('two-step elevation win is marked before tapping, confirmed only by End Turn',()=>{
 const s=placed();s.board['-2,0'].height=1;s.board['-1,0'].height=2;s.board['0,0'].height=3;
 const options=targetingModel(turnActions(s,true,0));
 const intent=targetIntent(options.targets,'0,0');
 assert.equal(intent.kind,'commit');assert.equal(intent.action.winning,true);
 assert.deepEqual(intent.action.data,{figure:0,move:'0,0',steps:['-1,0','0,0']});
 const result=applyMoveSequence(s,0,0,'0,0',intent.action.data.steps).at(-1);
 assert.equal(result.pendingWinner,0);assert.equal(result.status,'playing');assert(canCommit(result));assert.equal(legalBuilds(result).length,0);
 // A winning first step must not be expanded into another route.
 s.board['-2,0'].height=2;s.board['-1,0'].height=3;
 assert(!routes(s).has('0,0'));
});
test('one tap executes both steps, immediate local preview and observer route agree, undo is stepwise',()=>{
 let flow=createLobby('A',0);flow=joinLobby(flow,'B');flow=roomAction(flow,0,'select',{god:'wolf'},0);flow=roomAction(flow,1,'select',{god:'domovoy'},0);
 flow=roomAction(flow,0,'ready',{value:true},0);flow=roomAction(flow,1,'ready',{value:true},0);flow=advanceRoom(flow,3001);
 for(const id of ['-2,0','2,0','-1,-1','1,1'])flow=roomAction(flow,flow.game.turn,'place',{target:id},3002);
 const before=structuredClone(flow.game),route=routes(before).get('0,0'),data={figure:0,move:route.target,steps:route.steps},rev=5;
 const preview=createMovePreview(before,0,0,data.move,rev,data.steps);
 assert(preview);assert.equal(preview.state.positions[0][0],'0,0');
 assert.throws(()=>roomAction(flow,1,'move',data));
 for(const bad of [null,[],['0,0'],['-1,0','-2,0','0,0'],['-1,0','-1,1']])assert.throws(()=>roomAction(flow,0,'move',{...data,steps:bad}));
 assert.deepEqual(flow.game,before);assert.equal(flow.history.length,0);
 flow=roomAction(flow,0,'move',data);assert.equal(flow.history.length,2);assert.equal(flow.stats[0].moves,2);
 assert.deepEqual(moveDisplayState(flow.game,rev+1,preview),flow.game);assert.deepEqual(preview.state,flow.game);
 assert.deepEqual(remotePawnMoves(before,flow.game,1)[0].path,['-2,0','-1,0','0,0']);
 const after=flow.game;
 flow=roomAction(flow,0,'undo');assert.equal(flow.game.positions[0][0],'-1,0');assert.equal(flow.stats[0].moves,1);assert.equal(flow.game.phase,'move');
 assert.deepEqual(remotePawnMoves(after,flow.game,1)[0].path,['0,0','-1,0']);
 flow=roomAction(flow,0,'undo');assert.deepEqual(flow.game,before);assert.equal(flow.stats[0].moves,0);
});
test('shared charcoal has access to the wolf controller’s full movement range, without height victory',()=>{
 const s=placed(['wolf','domovoy','leshy']);
 s.board['1,1'].height=1;s.board['0,1'].height=2;s.board['0,0'].height=3;
 const option=routes(s,2).get('0,0');
 assert(option);assert.equal(option.steps.length,2);assert.equal(option.winning,false);
 const result=applyMoveSequence(s,0,2,option.target,option.steps).at(-1);
 assert.equal(result.positions[3][0],'0,0');assert.equal(result.phase,'build');assert.equal(result.pendingWinner,undefined);
});
