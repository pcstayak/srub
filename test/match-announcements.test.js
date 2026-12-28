import {test} from 'node:test';
import assert from 'node:assert/strict';
import {translate} from '../public/i18n.js';
import {announcementEvents,announcementSnapshot,placementAnnouncement} from '../public/ui/match-announcements.js';
const game=(turn=0,n=1,placementCount=4,status='playing')=>({id:'0:1',phase:'game',status,turn,turnNumber:n,placementCount});
test('only real transitions announce; selection and repeated poll do not',()=>{
 const a=game();assert.deepEqual(announcementEvents(a,{...a}),[]);
 assert.deepEqual(announcementEvents(a,game(1,2)),[{kind:'turn',seat:1}]);
 assert.deepEqual(announcementEvents(null,game(0,1,0,'placing')),[{kind:'start'},{kind:'placement',seat:0,shared:false}]);
 assert.deepEqual(announcementEvents(null,a),[{kind:'turn',seat:0}]);
 assert.deepEqual(announcementEvents(a,{...a,phase:'results',winner:0}),[{kind:'result',seat:0}]);
});
test('a replayed result and non-game screens do not replay a banner',()=>{
 const s={...game(),phase:'results',winner:0};
 assert.deepEqual(announcementEvents(s,s),[]);
 assert.deepEqual(announcementEvents(s,null),[]);
 assert.equal(announcementSnapshot({phase:'game',matchNumber:2,game:{turn:0}},5).id,'5:2');
});

test('setup announces the active player and a separate placement instruction, including the shared pawn',()=>{
 const a={...game(0,1,0,'placing'),playerCount:3};
 const b={...a,turn:1,placementCount:1};
 const events=announcementEvents(a,b);
 assert.deepEqual(events,[{kind:'placement',seat:1,shared:false}]);
 const en=s=>translate('en',s);
 assert.deepEqual(placementAnnouncement(events[0],'Kai',true,en),{title:'Kai',subtitle:'Place your pawn'});
 assert.deepEqual(placementAnnouncement(events[0],'Kai',false,en),{title:'Kai',subtitle:'Placing a pawn'});
 const shared=announcementEvents(b,{...a,placementCount:3})[0];
 assert.deepEqual(shared,{kind:'placement',seat:0,shared:true});
 assert.deepEqual(placementAnnouncement(shared,'Stan',true,en),{title:'Stan',subtitle:'Place the charcoal pawn'});
 assert.deepEqual(placementAnnouncement(shared,'Stan',false,s=>translate('ru',s)),{title:'Stan',subtitle:'Ставит угольного духа'});
 assert.deepEqual(announcementEvents({...a,placementCount:3},game()),[{kind:'turn',seat:0}]);
});

test('regular enemy turn banner names the active player in both languages',async()=>{
 const {turnAnnouncement}=await import('../public/ui/match-announcements.js');
 for(const [locale,own,enemy] of [['en','Your turn','Turn: Kai'],['ru','Ваш ход','Ход: Kai']]){
  const t=s=>translate(locale,s);
  assert.equal(turnAnnouncement('Kai',true,t),own);
  assert.equal(turnAnnouncement('Kai',false,t),enemy);
 }
});
test('haptic only fires once for an actual own turn or placement; unsupported device is safe',async()=>{
 const {turnHaptic}=await import('../public/ui/match-announcements.js');
 const pulses=[],device={vibrate(ms){pulses.push(ms);return true;}};
 const a=game(1,2),b=game(0,3);
 assert.equal(turnHaptic(announcementEvents(a,b),0,device),true);
 assert.equal(turnHaptic(announcementEvents(b,b),0,device),false);
 assert.equal(turnHaptic(announcementEvents(b,game(1,4)),0,device),false);
 assert.equal(turnHaptic([{kind:'result',seat:0},{kind:'skipped',seat:0}],0,device),false);
 assert.equal(turnHaptic([{kind:'placement',seat:0}],0,device),true);
 assert.deepEqual(pulses,[45,45]);
 assert.equal(turnHaptic([{kind:'turn',seat:0}],0,{}),false);
 assert.equal(turnHaptic([{kind:'turn',seat:0}],0,{vibrate(){throw Error('not supported');}}),false);
});
