import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoomRealtime,roomSyncDelay} from '../public/ui/realtime-room.js';

function setup(){
  let time=0,id=0;
  const tasks=new Map(),sockets=[],statuses=[],revisions=[],ready=[];
  const setTimer=(fn,delay)=>{tasks.set(++id,{fn,at:time+delay});return id;};
  const clearTimer=id=>tasks.delete(id);
  const tick=ms=>{const end=time+ms;while(true){const next=[...tasks.entries()].sort((a,b)=>a[1].at-b[1].at)[0];if(!next||next[1].at>end)break;time=next[1].at;tasks.delete(next[0]);next[1].fn();}time=end;};
  class Socket{
    constructor(url){this.url=url;this.sent=[];sockets.push(this);}
    send(raw){this.sent.push(JSON.parse(raw));}
    close(){this.closed=true;}
    receive(message){this.onmessage({data:JSON.stringify(message)});}
    join(){this.onopen();const join=this.sent[0];this.receive({topic:join.topic,event:'phx_reply',ref:join.ref,payload:{status:'ok'}});}
    publish(revision){this.receive({topic:'realtime:srub:random',event:'broadcast',payload:{event:'srub_revision',payload:{revision}}});}
  }
  const client=createRoomRealtime({WebSocketImpl:Socket,onStatus:v=>statuses.push(v),onRevision:v=>revisions.push(v),onReady:()=>ready.push(true),setTimer,clearTimer});
  const config={url:'https://test.supabase.co',key:'sb_publishable_test',topic:'srub:random'};
  return {client,config,sockets,statuses,revisions,ready,tick,tasks};
}
test('join, invalidation, and teardown: no client game state or secret is sent',()=>{
  const {client,config,sockets,statuses,revisions,ready,tasks}=setup();
  client.connect(config);client.connect(config);assert.equal(sockets.length,1);
  const s=sockets[0];assert.equal(new URL(s.url).searchParams.get('apikey'),config.key);
  s.join();assert.deepEqual(statuses,[true]);assert.equal(ready.length,1);
  const msg=s.sent[0];assert.equal(msg.event,'phx_join');assert.equal(msg.payload.config.private,false);
  s.publish(3);s.publish('4');s.receive({topic:'other',event:'broadcast',payload:{event:'srub_revision',payload:{revision:5}}});
  assert.deepEqual(revisions,[3]);client.stop();assert.equal(s.closed,true);assert.equal(tasks.size,0);assert.deepEqual(statuses,[true,false]);
});
test('missed heartbeat reconnects and requests reconciliation after joining again',()=>{
  const {client,config,sockets,statuses,ready,tick}=setup();
  client.connect(config);sockets[0].join();tick(20000);
  const hb=sockets[0].sent.at(-1);assert.equal(hb.event,'heartbeat');
  sockets[0].receive({topic:'phoenix',event:'phx_reply',ref:hb.ref,payload:{status:'ok'}});
  tick(20000);assert.equal(sockets.length,1);
  tick(20000);assert.deepEqual(statuses,[true,false]);tick(1000);assert.equal(sockets.length,2);
  sockets[1].join();assert.equal(ready.length,2);client.stop();
});
test('healthy clients reconcile slowly, fall back on disconnect, and honor countdown and failure backoff',()=>{
  assert.equal(roomSyncDelay({connected:true}),60000);
  assert.equal(roomSyncDelay({connected:false}),4000);
  assert.equal(roomSyncDelay({connected:true,wake:true}),100);
  assert.equal(roomSyncDelay({connected:true,phase:'countdown',countdownRemaining:1800}),1900);
  assert.equal(roomSyncDelay({failures:3,wake:true}),16000);
});
