import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createProfileService,nicknameId} from '../lib/profiles.js';
import {createGameService} from '../lib/game-service.js';
import {createBlobProfileStore} from '../lib/store.js';
import {initialProgress,unlockStatus,unlockCharacter,winReward,CHARACTER_GRAPH} from '../public/creatures/progression.js';
import {Conflict} from '../lib/store.js';

function records(){
 const m=new Map();let n=0;
 return {async read(id){return structuredClone(m.get(id)??null);},async write(id,profile,etag=null){
   if(etag===null?m.has(id):m.get(id)?.etag!==etag)throw new Conflict();
   m.set(id,{profile:structuredClone(profile),etag:String(++n)});
 }};
}
test('normalized nickname has a stable ID, and separate service instances recover saved profile without resetting it',async()=>{
 const store=records(),a=createProfileService({...store,pause:async()=>{}}),b=createProfileService({...store,pause:async()=>{}});
 const p=await a.resolve('  Кáй  '),same=await b.resolve('КA\u0301Й'.replace('A','a'));
 // Case and canonical Unicode forms resolve the same nickname.
 assert.equal(p.id,nicknameId('кáй'));assert.equal(same.id,p.id);
 assert.deepEqual(p.unlocked,['domovoy','leshy']);assert.deepEqual(p.water,{life:0,death:0});
 const credits=await Promise.all([a.award(p.id,'match-1','domovoy'),b.award(p.id,'match-1','domovoy'),a.award(p.id,'match-2','leshy')]);
 const saved=await b.resolve('кáй');assert.deepEqual(saved.water,{life:1,death:1});
 await a.unlock(p.id,'giant');await b.unlock(p.id,'wolf');
 const loaded=await b.resolve('КÁЙ');assert.deepEqual(loaded.water,{life:0,death:0});assert(loaded.unlocked.includes('giant')&&loaded.unlocked.includes('wolf'));
 await assert.rejects(()=>a.unlock(p.id,'healer'),/Недостаточно воды/);
 assert.deepEqual((await b.unlock(p.id,'giant')).water,{life:0,death:0});
});
test('only matching branch water pays for each node; starter affinity and prerequisites are explicit',()=>{
 let p=winReward(initialProgress(),'domovoy');
 assert.equal(unlockStatus(p,'witch').reason,'water');p=unlockCharacter(p,'healer');assert.equal(p.water.life,0);
 p=winReward(p,'healer');assert.equal(p.water.life,1);
 assert.equal(CHARACTER_GRAPH.find(n=>n.id==='witch').requires[0],'leshy');
 assert.equal(unlockStatus({...p,unlocked:['domovoy'],water:{life:5,death:5}},'wolf').reason,'prerequisite');
});
test('profile blob persists without room TTL and rejects stale ETags',async()=>{
 class BlobNotFoundError extends Error{};class BlobPreconditionFailedError extends Error{};
 const objects=new Map(),writes=[];
 let n=0;
 const sdk={BlobNotFoundError,BlobPreconditionFailedError,
 async head(path){if(!objects.has(path))throw new BlobNotFoundError();return {etag:objects.get(path).etag};},
 async get(path){const item=objects.get(path);return item?{statusCode:200,stream:new Response(item.body).body}:null;},
 async put(path,body,opts){const prev=objects.get(path);if(prev&&!opts.allowOverwrite||opts.ifMatch&&opts.ifMatch!==prev?.etag)throw new BlobPreconditionFailedError();writes.push({path,opts});objects.set(path,{body,etag:String(++n)});}
 };
 const store=createBlobProfileStore(sdk),a=createProfileService(store);
 const p=await a.resolve('Durable');await a.award(p.id,'match','leshy');await a.unlock(p.id,'witch');
 const b=createProfileService(createBlobProfileStore(sdk));
 assert((await b.resolve('durable')).unlocked.includes('witch'));
 assert(writes.every(w=>w.path.startsWith('srub-profiles-v1/')&&w.opts.access==='private'&&!('ttlDays' in w.opts)));
 const stale=await store.read(p.id);await a.award(p.id,'match2','witch');await assert.rejects(()=>store.write(p.id,stale.profile,stale.etag),Conflict);
});
test('online lobby enforces unlocks; a completed win awards once, allows unlock, and persists across rooms',async()=>{
 const ps=createProfileService(records()),service=createGameService({profileService:ps});
 const a=(await service({op:'create',name:'Progress A'})).body;
 assert.deepEqual(a.room.players[0].unlocked,['domovoy','leshy']);
 assert.equal((await service({op:'join',code:a.code,name:' progress a '})).status,400);
 const b=(await service({op:'join',code:a.code,name:'Progress B'})).body;
 let h=b;const auth=[a.auth,b.auth];
 const op=async(seat,op,data={},expected=200)=>{
   const r=await service({op,code:a.code,auth:auth[seat],revision:h.revision,...data});assert.equal(r.status,expected,JSON.stringify(r.body));if(expected===200)h=r.body;return r;
 };
 assert.equal(h.room.devAllCharacters,true);await op(1,'devCharacters',{value:false},400);await op(0,'select',{god:'wolf'});assert(!h.room.players[0].unlocked.includes('wolf'));await op(0,'devCharacters',{value:false});assert.equal(h.room.players[0].god,null);await op(0,'select',{god:'wolf'},400);await op(0,'unlock',{character:'giant'},400);
 await op(0,'select',{god:'domovoy'});await op(1,'select',{god:'leshy'});
 await op(0,'ready',{value:true});await op(1,'ready',{value:true});
 await new Promise(r=>setTimeout(r,Math.max(0,h.room.countdownEndsAt-Date.now())+20));
 await op(1,'resign');assert.equal(h.room.result.winner,0);
 assert.deepEqual(h.room.players[0].water,{life:1,death:0});assert.deepEqual(h.room.players[1].water,{life:0,death:0});
 await op(0,'state');await op(1,'state');assert.equal(h.room.players[0].water.life,1);
 await op(0,'unlock',{character:'wolf'},400);await op(0,'unlock',{character:'giant'});
 assert(h.room.players[0].unlocked.includes('giant'));assert.equal(h.room.players[0].water.life,0);
 const next=(await service({op:'create',name:'progress a'})).body;
 assert.equal(next.room.players[0].profileId,a.room.players[0].profileId);assert(next.room.players[0].unlocked.includes('giant'));
 assert.equal((await service({op:'select',code:next.code,auth:next.auth,revision:next.revision,god:'giant'})).status,200);
});
