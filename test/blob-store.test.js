import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createBlobStore,Conflict} from '../lib/store.js';
import {createGameService} from '../lib/game-service.js';
class BlobNotFoundError extends Error {}
class BlobPreconditionFailedError extends Error {}
// Faithful optimistic concurrency: the object ETag is returned by head/put;
// the delivery ETag is a different validator once the serialized board grows.
function fakeBlob(){
  const objects=new Map(),calls=[];
  let sequence=0,rejectOnce=false;
  const sdk={
    BlobNotFoundError,BlobPreconditionFailedError,
    async head(path){
      calls.push({kind:'head',path});
      const item=objects.get(path);if(!item)throw new BlobNotFoundError();
      return {etag:item.etag};
    },
    async get(path,options){
      calls.push({kind:'get',path,options});
      const item=objects.get(path);if(!item)return null;
      const hasBoard=Boolean(JSON.parse(item.body).flow.game);
      return {statusCode:200,stream:new Response(item.body).body,blob:{etag:hasBoard?`W/"delivery-${item.etag}"`:item.etag}};
    },
    async put(path,body,options){
      calls.push({kind:'put',path,options});
      const prev=objects.get(path);
      if(rejectOnce){rejectOnce=false;throw new BlobPreconditionFailedError('transient CAS rejection');}
      if(prev&&!options.allowOverwrite)throw new Error('already exists');
      if(options.ifMatch&&options.ifMatch!==prev?.etag)throw new BlobPreconditionFailedError();
      const etag='storage-'+(++sequence);objects.set(path,{body,etag});return {etag};
    },
  };
  return {sdk,objects,calls,rejectNext:()=>{rejectOnce=true;}};
}
test('Blob polling uses one consistent read; writes use metadata ETag fetched before the body',async()=>{
 const f=fakeBlob(),db=createBlobStore(f.sdk);
 assert.equal(await db.readRoom('AAAA22',{forWrite:true}),null);
 const room={revision:0,flow:{game:{board:{}}}};
 await db.writeRoom('AAAA22',room);
 f.calls.length=0;
 assert.equal((await db.readRoom('AAAA22')).room.revision,0);
 assert.deepEqual(f.calls.map(c=>c.kind),['get']);
 assert.equal(f.calls[0].options.useCache,false);
 f.calls.length=0;
 const a=await db.readRoom('AAAA22',{forWrite:true});
 assert.deepEqual(f.calls.map(c=>c.kind),['head','get']);
 assert.equal(a.etag,'storage-1');
 // The previous implementation used the weak delivery ETag here and failed.
 await assert.rejects(db.writeRoom('AAAA22',{...a.room,revision:1},'W/"delivery-storage-1"'),Conflict);
 await db.writeRoom('AAAA22',{...a.room,revision:1},a.etag);
 assert.equal((await db.readRoom('AAAA22')).room.revision,1);
});
test('a write between metadata and body reads cannot be silently overwritten',async()=>{
 const f=fakeBlob(),db=createBlobStore(f.sdk);
 await db.writeRoom('AAAA22',{revision:0,flow:{game:{}}});
 const originalGet=f.sdk.get;
 let interleave=true;
 f.sdk.get=async(path,options)=>{
   if(interleave){
     interleave=false;
     await f.sdk.put(path,JSON.stringify({revision:1,updatedAt:Date.now(),flow:{game:{}}}),{allowOverwrite:true,ifMatch:'storage-1'});
   }
   return originalGet(path,options);
 };
 const reader=createBlobStore(f.sdk),record=await reader.readRoom('AAAA22',{forWrite:true});
 assert.equal(record.room.revision,1);assert.equal(record.etag,'storage-1');
 await assert.rejects(reader.writeRoom('AAAA22',{...record.room,revision:2},record.etag),Conflict);
 assert.equal((await db.readRoom('AAAA22')).room.revision,1);
});
test('full room lifecycle on a Blob with transformed delivery ETags, including second placement and retry',async()=>{
 const f=fakeBlob(),db=createBlobStore(f.sdk),service=createGameService({read:db.readRoom,write:db.writeRoom,pause:async()=>{}});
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
