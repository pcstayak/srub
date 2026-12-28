import test from 'node:test';
import assert from 'node:assert/strict';
import {createSupabaseStore,supabaseRealtimeConfig} from '../lib/supabase-store.js';
import {Conflict} from '../lib/store.js';
import {createGameService} from '../lib/game-service.js';
import {createProfileService} from '../lib/profiles.js';
function mock(){
  const tables={srub_rooms:new Map(),srub_profiles:new Map()},calls=[];
  let time=Date.now(),tag=0,rejectOnce=false;
  const fetchImpl=async(url,opt)=>{
    calls.push({url,opt});const table=tables[url.pathname.split('/').at(-1)],key=table===tables.srub_rooms?'code':'id';
    const response=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
    const body=opt.body&&JSON.parse(opt.body);
    if(opt.method==='POST'){
      if(table.has(body[key]))return response({code:'23505'},409);
      table.set(body[key],body);return response([{etag:body.etag}],201);
    }
    const entry=table.get(url.searchParams.get(key).slice(3));
    if(!entry||url.searchParams.has('expires_at')&&entry.expires_at<=url.searchParams.get('expires_at').slice(3))return response([]);
    if(opt.method==='PATCH'){
      if(rejectOnce){rejectOnce=false;return response([]);}
      if(entry.etag!==url.searchParams.get('etag').slice(3))return response([]);
      Object.assign(entry,body);return response([{etag:entry.etag}]);
    }
    return response([{body:entry.body,etag:entry.etag}]);
  };
  return {calls,tables,advance:ms=>time+=ms,rejectNext:()=>{rejectOnce=true;},store:createSupabaseStore({url:'https://srub.supabase.co',secret:'sb_secret_test',fetchImpl,now:()=>time,etagFactory:()=>String(++tag)})};
}
test('atomic room CAS refuses stale or duplicate writes; rooms expire after 24 hours',async()=>{
  const {store,calls,advance}=mock();
  await store.writeRoom('ABC234',{revision:0});
  const a=await store.readRoom('ABC234'),b=await store.readRoom('ABC234');
  await store.writeRoom('ABC234',{revision:1},a.etag);
  await assert.rejects(store.writeRoom('ABC234',{revision:2},b.etag),Conflict);
  await assert.rejects(store.writeRoom('ABC234',{revision:2}),Conflict);
  assert.equal((await store.readRoom('ABC234')).room.revision,1);
  assert.equal(calls[0].opt.headers.apikey,'sb_secret_test');
  assert.equal(calls[0].opt.headers.Authorization,undefined);
  advance(24*60*60*1000+1);assert.equal(await store.readRoom('ABC234'),null);
});
test('profile store persists after room expiration and refuses stale updates',async()=>{
  const {store,advance}=mock();
  await store.writeProfile('abc',{water:1});
  const first=await store.readProfile('abc');
  await store.writeProfile('abc',{water:2},first.etag);
  await assert.rejects(store.writeProfile('abc',{water:3},first.etag),Conflict);
  advance(2*24*60*60*1000);
  assert.equal((await store.readProfile('abc')).profile.water,2);
});
test('browser config exposes publishable key only, never service-role key',()=>{
  const env={SUPABASE_URL:'https://srub.supabase.co',SUPABASE_SECRET_KEY:'sb_secret_one',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_two'};
  assert.deepEqual(supabaseRealtimeConfig({identity:'unique'},env),{url:env.SUPABASE_URL,key:env.SUPABASE_PUBLISHABLE_KEY,topic:'srub:unique'});
  assert.equal(supabaseRealtimeConfig({identity:'unique'},{...env,SUPABASE_PUBLISHABLE_KEY:env.SUPABASE_SECRET_KEY}),null);
});

test('full room lifecycle on the Supabase adapter, including second placement and retry',async()=>{
 const f=mock(),db=f.store,profileService=createProfileService({read:db.readProfile,write:db.writeProfile,pause:async()=>{}}),service=createGameService({read:db.readRoom,write:db.writeRoom,pause:async()=>{},profileService});
 const a=(await service({op:'create',name:'Host'})).body;
 const b=(await service({op:'join',code:a.code,name:'Guest'})).body;
 const keys=[a.auth,b.auth],code=a.code;
 const req=(seat,op,revision,data={})=>service({op,code,auth:keys[seat],revision,...data});
 let h=b;
 for(const [seat,op,data] of [[0,'select',{god:'domovoy'}],[1,'select',{god:'leshy'}],[0,'ready',{value:true}],[1,'ready',{value:true}]]){
   const r=await req(seat,op,h.revision,data);assert.equal(r.status,200);h=r.body;
 }
 await new Promise(r=>setTimeout(r,Math.max(0,h.room.countdownEndsAt-Date.now())+20));
 h=(await req(0,'state')).body;
 const start=h.state.startSeat;
 const cells=start===0?['-2,0','2,0','-1,-1','1,1']:['2,0','-2,0','1,1','-1,-1'];
 for(let i=0;i<cells.length;i++){
   if(i===1)f.rejectNext();
   const seat=h.state.turn;
   h=(await req(seat,'state')).body;
   const result=await req(seat,'place',h.revision,{target:cells[i]});
   assert.equal(result.status,200,`placement ${i+1}: ${result.body.error}`);
   h=result.body;
 }
 assert.equal(h.state.status,'playing');assert.equal(h.state.placementCount,4);
 const stale=await req(start,'place',h.revision-1,{target:'0,0'});assert.equal(stale.status,409);
 const before=h.revision,seat=h.state.turn;
 const results=await Promise.all([req(seat,'resign',before),req(seat,'resign',before)]);
 assert.equal(results.filter(r=>r.status===200).length,1);
 h=(await req(0,'state')).body;assert.equal(h.room.phase,'results');assert.equal(h.room.score[1-seat],1);
});

test('Supabase profile progression is recovered by another service instance after room expiration',async()=>{
  const {store,advance}=mock();
  const options={read:store.readProfile,write:store.writeProfile,pause:async()=>{}};
  const a=createProfileService(options),p=await a.resolve('Durable');
  await a.award(p.id,'match','leshy');await a.unlock(p.id,'witch');
  advance(2*24*60*60*1000);
  const b=createProfileService(options);
  assert((await b.resolve('durable')).unlocked.includes('witch'));
  const stale=await store.readProfile(p.id);
  await b.award(p.id,'match2','witch');
  await assert.rejects(store.writeProfile(p.id,stale.profile,stale.etag),Conflict);
});
