import {randomBytes,randomInt,timingSafeEqual} from 'node:crypto';
import {createLobby,joinLobby,advanceRoom,roomAction} from '../public/room-flow.js';
import {readRoom,writeRoom,Conflict} from './store.js';
const ALPHABET='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const roomCode=()=>Array.from({length:6},()=>ALPHABET[randomInt(ALPHABET.length)]).join('');
const token=()=>randomBytes(24).toString('base64url');
const cleanName=s=>typeof s==='string'?s.trim().slice(0,24):'';
const fail=(status,message)=>({status,body:{error:message}});
const okay=(room,seat,extra={})=>{
  const now=Date.now(),flow=advanceRoom(room.flow,now);
  return {status:200,body:{code:room.code,seat,revision:room.revision,room:flow,state:flow.game,serverTime:now,...extra}};
};
function authorized(secrets,value) {
  if(typeof value!=='string')return -1;
  const b=Buffer.from(value);
  return secrets.findIndex(s=>{const a=Buffer.from(s);return a.length===b.length&&timingSafeEqual(a,b)});
}
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));

// Dependency injection permits testing real Blob-shaped conditional-write
// behavior without requiring credentials or a production store.
export function createGameService({read=readRoom,write=writeRoom,pause=delay}={}){
 return async function gameService(input){
  try {
    const {op,code,auth,name,revision}=input??{};
    if(op==='create'){
      if(!cleanName(name))return fail(400,'Введите имя.');
      for(let i=0;i<5;i++){
        const capacity=[2,3,4].includes(input.capacity)?input.capacity:2;
        const room={code:roomCode(),secrets:[token()],revision:0,flow:createLobby(cleanName(name),randomInt(capacity),{capacity}),updatedAt:Date.now()};
        try{await write(room.code,room);return okay(room,0,{auth:room.secrets[0]});}catch(e){if(!(e instanceof Conflict))throw e;}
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
          room.flow=joinLobby(room.flow,cleanName(name));room.secrets.push(token());
          room.revision++;
          await write(code,room,etag);
          const seat=room.secrets.length-1;return okay(room,seat,{auth:room.secrets[seat]});
        }
        const seat=authorized(room.secrets,auth);
        if(seat<0)return fail(403,'Вход в комнату недействителен.');
        if(op==='state')return okay(room,seat);
        if(revision!==room.revision)return fail(409,'Состояние комнаты изменилось. Повторите действие.');
        try{room.flow=roomAction(room.flow,seat,op,input,Date.now());}
        catch(e){return fail(400,e.message);}
        room.revision++;
        await write(code,room,etag);
        return okay(room,seat);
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
