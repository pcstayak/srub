import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gameService} from '../lib/game-service.js';
import {legalMoves,legalBuilds} from '../public/rules.js';

test('four authenticated clients share live draft and per-action undo; a fifth cannot join',async()=>{
 const a=(await gameService({op:'create',name:'Test A',capacity:4})).body;
 const auth=[a.auth],code=a.code;let h=a;
 for(let i=1;i<4;i++){
   const j=await gameService({op:'join',code,name:'Test '+i});
   assert.equal(j.status,200);assert.equal(j.body.seat,i);auth.push(j.body.auth);h=j.body;
 }
 assert.equal((await gameService({op:'join',code,name:'Extra'})).status,409);
 const action=async(op,seat,extra={})=>{const r=await gameService({op,code,auth:auth[seat],revision:h.revision,...extra});assert.equal(r.status,200,JSON.stringify(r.body));return h=r.body;};
 for(const [seat,god] of ['domovoy','leshy','domovoy','leshy'].entries())await action('select',seat,{god});
 for(let seat=0;seat<4;seat++)await action('ready',seat,{value:true});
 await new Promise(r=>setTimeout(r,Math.max(0,h.room.countdownEndsAt-Date.now())+20));
 h=await action('state',0);assert.equal(h.state.status,'placing');
 for(const target of ['-2,0','2,0','-1,-1','1,1'])await action('place',h.state.turn,{target});
 const actor=h.state.turn,spectator=(actor+1)%4,before=structuredClone(h.state);
 await action('move',actor,{figure:0,move:legalMoves(h.state,actor,0)[0]});
 assert.deepEqual((await gameService({op:'state',code,auth:auth[spectator]})).body.state,h.state);
 assert.equal((await gameService({op:'undo',code,auth:auth[spectator],revision:h.revision})).status,400);
 await action('undo',actor);assert.deepEqual(h.state,before);
 assert.deepEqual((await gameService({op:'state',code,auth:auth[spectator]})).body.state,before);
 await action('move',actor,{figure:0,move:legalMoves(h.state,actor,0)[0]});
 if(h.state.phase==='move')await action('finishMove',actor);
 const build=legalBuilds(h.state).find(x=>!x.powerId);await action('build',actor,{target:build.target});
 await action('commit',actor);assert.equal(h.state.turn,spectator);
});

test('authenticated multi-step movement is an atomic room change, with each step reversible and visible remotely',async()=>{
 const a=(await gameService({op:'create',name:'Route A'})).body;
 const b=(await gameService({op:'join',code:a.code,name:'Route B'})).body;
 const auth=[a.auth,b.auth],code=a.code;let h=b;
 const send=(op,seat,extra={})=>gameService({op,code,auth:auth[seat],revision:h.revision,...extra});
 const action=async(op,seat,extra={})=>{const r=await send(op,seat,extra);assert.equal(r.status,200,JSON.stringify(r.body));return h=r.body;};
 const actor=h.room.nextStartSeat,observer=1-actor;
 await action('select',actor,{god:'wolf'});await action('select',observer,{god:'domovoy'});
 await action('ready',actor,{value:true});await action('ready',observer,{value:true});
 await new Promise(r=>setTimeout(r,Math.max(0,h.room.countdownEndsAt-Date.now())+20));
 h=await action('state',actor);
 for(const target of ['-2,0','2,0','-1,-1','1,1'])await action('place',h.state.turn,{target});
 const before=structuredClone(h.state),rev=h.revision,data={figure:0,move:'0,0',steps:['-1,0','0,0']};
 assert.equal((await send('move',observer,data)).status,400);
 assert.equal((await send('move',actor,{...data,steps:['-2,1','0,0']})).status,400);
 assert.deepEqual((await send('state',observer)).body.state,before);
 await action('move',actor,data);assert.equal(h.revision,rev+1);assert.equal(h.room.stats[actor].moves,2);
 assert.deepEqual(h.state.pendingMove.path,['-2,0','-1,0','0,0']);
 assert.deepEqual((await send('state',observer)).body.state,h.state);
 await action('undo',actor);assert.equal(h.state.positions[actor][0],'-1,0');assert.equal(h.room.stats[actor].moves,1);
 await action('undo',actor);assert.deepEqual(h.state,before);assert.equal(h.room.stats[actor].moves,0);
});
