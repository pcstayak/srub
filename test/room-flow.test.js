import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createLobby,joinLobby,roomAction,advanceRoom,COUNTDOWN_MS} from '../public/room-flow.js';
const select=(flow,seat,god)=>roomAction(flow,seat,'select',{god},100);
const ready=(flow,seat,value=true)=>roomAction(flow,seat,'ready',{value},100);
function picked(){
 let f=joinLobby(createLobby('A',1),'B');
 f=select(f,0,'domovoy');return select(f,1,'leshy');
}
test('lobby offers only unlocked characters, blocks duplicate selections and readiness before both players join',()=>{
 let f=createLobby('A');
 assert.throws(()=>ready(f,0));
 assert.throws(()=>select(f,0,'unknown'));
 f=select(f,0,'domovoy');assert.throws(()=>ready(f,0));
 f=joinLobby(f,'B');
 assert.throws(()=>select(f,1,'domovoy'));assert.throws(()=>ready(f,1));
 const freed=select(f,0,null);assert.equal(freed.players[0].god,null);assert.equal(select(freed,1,'domovoy').players[1].god,'domovoy');
 assert.throws(()=>joinLobby(f,'C'));
 f=ready(f,0);assert.throws(()=>select(f,0,'leshy'));
 assert.equal(f.phase,'lobby');assert.equal(f.game,null);
});
test('both ready sets one countdown timestamp; cancellation works before deadline; no early actions',()=>{
 let f=ready(ready(picked(),0),1);
 assert.equal(f.phase,'countdown');assert.equal(f.countdownEndsAt,100+COUNTDOWN_MS);
 assert.equal(ready(f,1).countdownEndsAt,f.countdownEndsAt);
 assert.throws(()=>roomAction(f,1,'place',{target:'2,0'},3099));
 assert.equal(advanceRoom(f,3099).phase,'countdown');
 assert.equal(ready(f,0,false).phase,'lobby');
 const a=advanceRoom(f,3100),b=advanceRoom(f,5000);assert.deepEqual(a,b);
 assert.equal(a.game.status,'placing');assert.equal(a.game.turn,1);
 assert.throws(()=>roomAction(f,0,'ready',{value:false},3100));
});
test('results award room score exactly once; independent votes restart selection without resetting score',()=>{
 let f=advanceRoom(ready(ready(picked(),0),1),3100);
 f=roomAction(f,0,'resign',{},4000);
 assert.equal(f.phase,'results');assert.equal(f.result.winner,1);assert.deepEqual(f.score,[0,1]);
 assert.throws(()=>roomAction(f,0,'resign',{},4001));
 f=roomAction(f,0,'rematch',{value:true});assert.equal(f.phase,'results');
 f=roomAction(f,0,'rematch',{value:false});assert.equal(f.players[0].rematch,false);
 f=roomAction(f,1,'rematch',{value:true});assert.equal(f.phase,'results');
 f=roomAction(f,0,'rematch',{value:true});assert.equal(f.phase,'lobby');
 assert.equal(f.matchNumber,2);assert.equal(f.nextStartSeat,0);assert.deepEqual(f.score,[0,1]);
 assert(f.players.every(p=>!p.ready&&!p.rematch&&!p.god&&p.unlocked.length===10));
 assert.equal(f.game,null);
});
test('closing the room prevents additional participants or gameplay',()=>{
 const f=roomAction(picked(),0,'leave');assert.equal(f.phase,'closed');assert.equal(f.closedBy,0);
 assert.throws(()=>joinLobby(f,'C'));assert.throws(()=>ready(f,1));
});

test('winning move transitions to results on commit, increments score and requires no build',()=>{
 let f=advanceRoom(ready(ready(picked(),0),1),3100);
 for(const target of ['2,0','-2,0','1,1','-1,-1'])f=roomAction(f,f.game.turn,'place',{target},3200);
 f.game.board['2,0'].height=2;f.game.board['1,0'].height=3;
 f=roomAction(f,1,'move',{figure:0,move:'1,0'},3300);
 assert.equal(f.game.phase,'commit');f=roomAction(f,1,'commit',{},3301);assert.equal(f.phase,'results');assert.equal(f.result.reason,'height');assert.equal(f.result.winner,1);
 assert.equal(f.result.stats[1].moves,1);assert.equal(f.result.stats[1].builds,0);
 assert.deepEqual(f.score,[0,1]);
 assert.throws(()=>roomAction(f,1,'build',{target:'2,0'}));
});
