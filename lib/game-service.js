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
export async function gameService(input) {
  try {
    const {op,code,auth,name,revision}=input??{};
    if(op==='create'){
      if(!cleanName(name))return fail(400,'Введите имя.');
      for(let i=0;i<5;i++){
        const room={code:roomCode(),secrets:[token()],revision:0,flow:createLobby(cleanName(name),randomInt(2)),updatedAt:Date.now()};
        try{await writeRoom(room.code,room);return okay(room,0,{auth:room.secrets[0]});}catch(e){if(!(e instanceof Conflict))throw e;}
      }
      return fail(503,'Не удалось создать комнату. Попробуйте ещё раз.');
    }
    if(typeof code!=='string'||!/^[A-HJ-NP-Z2-9]{6}$/.test(code))return fail(400,'Код должен содержать 6 букв или цифр.');
    const record=await readRoom(code);
    if(!record)return fail(404,'Комната не найдена или уже истекла.');
    const {room,etag}=record;
    if(op==='join'){
      if(!cleanName(name))return fail(400,'Введите имя.');
      if(room.flow.phase!=='lobby'||room.secrets.length!==1)return fail(409,'Комната уже заполнена или закрыта.');
      room.flow=joinLobby(room.flow,cleanName(name));room.secrets.push(token());
      room.revision++;
      await writeRoom(code,room,etag);
      return okay(room,1,{auth:room.secrets[1]});
    }
    const seat=authorized(room.secrets,auth);
    if(seat<0)return fail(403,'Вход в комнату недействителен.');
    if(op==='state')return okay(room,seat);
    if(revision!==room.revision)return fail(409,'Состояние комнаты изменилось. Повторите действие.');
    try{room.flow=roomAction(room.flow,seat,op,input,Date.now());}
    catch(e){return fail(400,e.message);}
    room.revision++;
    await writeRoom(code,room,etag);
    return okay(room,seat);
  }catch(e){
    if(e instanceof Conflict)return fail(409,'Другой игрок успел обновить комнату. Повторите действие.');
    console.error('Game operation failed:',e.message);
    return fail(503,'Сервер недоступен. Попробуйте позже.');
  }
}
