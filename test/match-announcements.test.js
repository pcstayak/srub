import {test} from 'node:test';
import assert from 'node:assert/strict';
import {announcementEvents,announcementSnapshot} from '../public/ui/match-announcements.js';
const game=(turn=0,n=1,placementCount=4,status='playing')=>({id:'0:1',phase:'game',status,turn,turnNumber:n,placementCount});
test('only real transitions announce; selection and repeated poll do not',()=>{
 const a=game();assert.deepEqual(announcementEvents(a,{...a}),[]);
 assert.deepEqual(announcementEvents(a,game(1,2)),[{kind:'turn',seat:1}]);
 assert.deepEqual(announcementEvents(null,game(0,1,0,'placing')),[{kind:'start'},{kind:'turn',seat:0}]);
 assert.deepEqual(announcementEvents(null,a),[{kind:'turn',seat:0}]);
 assert.deepEqual(announcementEvents(a,{...a,phase:'results',winner:0}),[{kind:'result',seat:0}]);
});
test('a replayed result and non-game screens do not replay a banner',()=>{
 const s={...game(),phase:'results',winner:0};
 assert.deepEqual(announcementEvents(s,s),[]);
 assert.deepEqual(announcementEvents(s,null),[]);
 assert.equal(announcementSnapshot({phase:'game',matchNumber:2,game:{turn:0}},5).id,'5:2');
});
