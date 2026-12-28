import {randomBytes,randomInt,timingSafeEqual} from 'node:crypto';
import {createLobby,joinLobby,advanceRoom,roomAction,applyProfile} from '../public/room-flow.js';
import {readRoom,writeRoom,Conflict} from './store.js';
import {supabaseRealtimeConfig} from './supabase-store.js';
const ALPHABET='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const roomCode=()=>Array.from({length:6},()=>ALPHABET[randomInt(ALPHABET.length)]).join('');
const token=()=>randomBytes(24).toString('base64url');
import {profiles,cleanNickname} from './profiles.js';
const cleanName=cleanNickname;
const fail=(status,message)=>({status,body:{error:message}});
const okay=(room,seat,extra={})=>{
  const now=Date.now(),flow=advanceRoom(room.flow,now);
  return {status:200,body:{code:room.code,seat,revision:room.revision,room:flow,state:flow.game,serverTime:now,realtime:supabaseRealtimeConfig(room),...extra}};
};
function authorized(secrets,value) {
  if(typeof value!=='string')return -1;
  const b=Buffer.from(value);
  return secrets.findIndex(s=>{const a=Buffer.from(s);return a.length===b.length&&timingSafeEqual(a,b)});
}
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));

// Dependency injection permits testing real Blob-shaped conditional-write
// behavior without requiring credentials or a production store.
export function createGameService({read=readRoom,write=writeRoom,pause=delay,profileService=profiles}={}){
 // Commit the room result first, then credit its stable match key. Every
 // results read or rematch retries settlement safely (CAS + idempotency).
 async function settle(room){
   const flow=room.flow;
   if(!flow.progression||flow.phase!=='results')return;
   const winner=flow.result.winner,p=flow.players[winner];
   const profile=await profileService.award(p.profileId,room.identity+':'+flow.matchNumber,p.god);
   applyProfile(flow,winner,profile);
   return winner;
 }
 async function respond(room,seat,extra={}){
   const settledSeat=await settle(room);
   if(seat!==settledSeat&&room.flow.progression&&['lobby','results'].includes(room.flow.phase)){
     const p=room.flow.players[seat];
     applyProfile(room.flow,seat,await profileService.get(p.profileId));
   }
   return okay(room,seat,extra);
 }
 return async function gameService(input){
  try {
    const {op,code,auth,name,revision}=input??{};
    if(op==='create'){
      if(!cleanName(name))return fail(400,'Введите имя.');
      const profile=await profileService.resolve(name);
      for(let i=0;i<5;i++){
        const capacity=[2,3,4].includes(input.capacity)?input.capacity:2;
        const room={code:roomCode(),secrets:[token()],revision:0,identity:token(),flow:createLobby(profile.name,randomInt(capacity),{capacity,profile}),updatedAt:Date.now()};
        try{await write(room.code,room);return await respond(room,0,{auth:room.secrets[0]});}catch(e){if(!(e instanceof Conflict))throw e;}
      }
      return fail(503,'Не удалось создать комнату. Попробуйте ещё раз.');
    }
    if(typeof code!=='string'||!/^[A-HJ-NP-Z2-9]{6}$/.test(code))return fail(400,'Код должен содержать 6 букв или цифр.');
    // Retry only a rejected CAS. Every attempt re-reads and re-validates the
    // ORIGINAL revision; a board action is never replayed on a newer turn.
    for(let attempt=0;attempt<3;attempt++){
      try{
        const record=await read(code,{forWrite:op!=='state'});
        if(!record)return fail(404,'Комната не найдена или уже истекла.');
        const {room,etag}=record;
        if(op==='join'){
          if(!cleanName(name))return fail(400,'Введите имя.');
          if(room.flow.phase!=='lobby'||room.secrets.length>=(room.flow.capacity??2))return fail(409,'Комната уже заполнена или закрыта.');
          const profile=room.flow.progression?await profileService.resolve(name):null;
          try{room.flow=joinLobby(room.flow,profile?.name??cleanName(name),profile);}catch(e){return fail(400,e.message);}
          room.secrets.push(token());
          room.revision++;
          await write(code,room,etag);
          const seat=room.secrets.length-1;return await respond(room,seat,{auth:room.secrets[seat]});
        }
        const seat=authorized(room.secrets,auth);
        if(seat<0)return fail(403,'Вход в комнату недействителен.');
        if(op==='state')return await respond(room,seat);
        if(revision!==room.revision)return fail(409,'Состояние комнаты изменилось. Повторите действие.');
        await settle(room);
        if(op==='unlock'){
          if(!room.flow.progression||!['lobby','results'].includes(room.flow.phase))return fail(400,'Открывать персонажей можно между партиями.');
          let profile;
          try{profile=await profileService.unlock(room.flow.players[seat].profileId,input.character);}
          catch(e){if(e instanceof Conflict)throw e;if(['Недостаточно воды.','Сначала откройте предыдущих персонажей.','Этот персонаж недоступен.'].includes(e.message))return fail(400,e.message);throw e;}
          applyProfile(room.flow,seat,profile);
        }else{
          if(op==='select'&&room.flow.progression)applyProfile(room.flow,seat,await profileService.get(room.flow.players[seat].profileId));
          try{room.flow=roomAction(room.flow,seat,op,input,Date.now());}
          catch(e){return fail(400,e.message);}
        }
        room.revision++;
        await write(code,room,etag);
        return await respond(room,seat);
      }catch(e){
        if(!(e instanceof Conflict)||op==='state'||attempt===2)throw e;
        // A losing concurrent request will observe the new revision next time;
        // a transient rejection against the same snapshot can complete safely.
        console.info('Room conditional write conflict; re-reading before retry.',{op,attempt:attempt+1});
        await pause(100*(attempt+1));
      }
    }
  }catch(e){
    if(e instanceof Conflict){console.warn('Room conditional write still rejected after retry.',{op:input?.op});return fail(409,'Другой игрок успел обновить комнату. Повторите действие.');}
    console.error('Game operation failed:',e.message);
    return fail(503,'Сервер недоступен. Попробуйте позже.');
  }
 };
}
export const gameService=createGameService();
