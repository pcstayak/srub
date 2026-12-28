import test from 'node:test';
import assert from 'node:assert/strict';
import {createSupabaseStore,supabaseRealtimeConfig} from '../lib/supabase-store.js';
import {Conflict} from '../lib/store.js';
function mock(){
  const tables={srub_rooms:new Map(),srub_profiles:new Map()},calls=[];
  let time=1_000_000,tag=0;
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
      if(entry.etag!==url.searchParams.get('etag').slice(3))return response([]);
      Object.assign(entry,body);return response([{etag:entry.etag}]);
    }
    return response([{body:entry.body,etag:entry.etag}]);
  };
  return {calls,tables,advance:ms=>time+=ms,store:createSupabaseStore({url:'https://srub.supabase.co',secret:'sb_secret_test',fetchImpl,now:()=>time,etagFactory:()=>String(++tag)})};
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
