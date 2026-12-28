// Room lifecycle is separate from the board engine. Serializable, server authoritative,
// and shared with the local practice mode. Progression can supply individual arsenals later.
import {CREATURES} from './creatures/catalog.js';
import {ALL_CHARACTER_IDS} from './creatures/progression.js';
import {newGame,applyPlacement,applyMoveSequence,applyBuild,applyPower,applyResignation,commitTurn,finishMove} from './rules.js';
export const COUNTDOWN_MS=3000;
const player=(name,profile)=>({name,god:null,unlocked:[...(profile?.unlocked??ALL_CHARACTER_IDS)],...(profile?{profileId:profile.id,water:{...profile.water}}:{}),ready:false,rematch:false});
export function applyProfile(flow,seat,profile){
  const p=flow.players[seat];
  if(p?.profileId===profile.id){p.unlocked=[...profile.unlocked];p.water={...profile.water};}
  return flow;
}
const counters=()=>({moves:0,builds:0,powers:0});
export function availableCharacters(flow,seat){
  const p=flow.players[seat];return p?(flow.devAllCharacters!==false?ALL_CHARACTER_IDS:p.unlocked).filter(id=>Object.hasOwn(CREATURES,id)):[];
}
export function createLobby(name,startSeat=0,{manualCommit=true,capacity=2,profile=null,devAllCharacters=true}={}){
  capacity=Math.max(2,Math.min(4,Number(capacity)||2));
  return {manualCommit,capacity,devAllCharacters,progression:Boolean(profile),phase:'lobby',players:[player(name,profile)],game:null,matchNumber:1,nextStartSeat:startSeat,countdownEndsAt:null,score:Array(capacity).fill(0),stats:Array.from({length:capacity},counters),result:null,closedBy:null};
}
export function joinLobby(flow,name,profile=null){
  if(flow.phase!=='lobby'||flow.players.length>=(flow.capacity??2))throw Error('В комнате уже два игрока или она закрыта.');
  if(profile&&flow.players.some(p=>p.profileId===profile.id))throw Error('Этот никнейм уже в комнате.');
  return {...flow,players:[...flow.players,player(name,profile)]};
}
// Resolve the shared timestamp without a background timer or extra datastore write.
// Every client sees the same starting board. The first action persists the promoted phase.
export function advanceRoom(flow,now=Date.now()){
  if(flow.phase!=='countdown'||now<flow.countdownEndsAt)return flow;
  return {...flow,phase:'game',countdownEndsAt:null,game:newGame(flow.players.map(({name,god})=>({name,god})),flow.nextStartSeat,{manualCommit:flow.manualCommit===true}),history:[]};
}
export function roomAction(flow,seat,op,data={},now=Date.now()){
  flow=advanceRoom(flow,now);
  if(!flow.players[seat])throw Error('Неизвестный участник.');
  if(flow.phase==='closed')throw Error('Комната закрыта.');
  const next=structuredClone(flow),p=next.players[seat],capacity=next.capacity??2;
  if(op==='leave'){
    if(next.phase==='game')throw Error('Сначала завершите партию.');
    next.phase='closed';next.closedBy=seat;return next;
  }
  if(op==='devCharacters'){
    if(seat!==0||next.phase!=='lobby')throw Error('Настройки разработчика доступны только хозяину в комнате.');
    if(typeof data.value!=='boolean')throw Error('Некорректная настройка.');
    if((next.devAllCharacters!==false)!==data.value){
      next.devAllCharacters=data.value;
      next.players.forEach((player,i)=>{player.ready=false;if(player.god&&!availableCharacters(next,i).includes(player.god))player.god=null;});
    }
    return next;
  }
  if(op==='select'){
    if(next.phase!=='lobby'||p.ready)throw Error('Сначала отмените готовность.');
    if(data.god===null){p.god=null;return next;}
    if(!availableCharacters(next,seat).includes(data.god))throw Error('Этот персонаж недоступен.');
    // Keep pieces visually distinct while the roster has only two starter characters.
    if((!next.progression||capacity===2)&&next.players.some((other,i)=>i!==seat&&other.god===data.god))throw Error('Персонаж уже выбран соперником.');
    p.god=data.god;return next;
  }
  if(op==='ready'){
    if(!['lobby','countdown'].includes(next.phase))throw Error('Выбор персонажей уже завершён.');
    if(typeof data.value!=='boolean')throw Error('Некорректная готовность.');
    if(data.value&&(!availableCharacters(next,seat).includes(p.god)||next.players.length<capacity))throw Error('Выберите персонажа и дождитесь соперника.');
    p.ready=data.value;
    if(next.players.length===capacity&&next.players.every(x=>x.ready&&x.god)){
      if(next.phase!=='countdown'){next.phase='countdown';next.countdownEndsAt=now+COUNTDOWN_MS;}
    }else{next.phase='lobby';next.countdownEndsAt=null;}
    return next;
  }
  if(op==='rematch'){
    if(next.phase!=='results')throw Error('Сначала завершите партию.');
    if(typeof data.value!=='boolean')throw Error('Некорректный голос.');
    p.rematch=data.value;
    if(next.players.every(x=>x.rematch)){
      next.phase='lobby';next.matchNumber++;next.nextStartSeat=(next.game.startSeat+1)%capacity;
      next.players.forEach(x=>{x.god=null;x.ready=false;x.rematch=false;});
      next.game=null;next.result=null;next.stats=Array.from({length:capacity},counters);
    }
    return next;
  }
  if(next.phase!=='game')throw Error('Партия ещё не началась или завершена.');
  const was=next.game;
  const draftAction=['build','power','finishMove'].includes(op);
  if(was.manualCommit&&draftAction){
    if(was.turn!==seat)throw Error('Сейчас ход соперника.');
    (next.history??=[]).push({game:structuredClone(was),stats:structuredClone(next.stats)});
  }
  if(op==='place')next.game=applyPlacement(was,seat,data.target);
  else if(op==='move'){
    const steps=applyMoveSequence(was,seat,data.figure,data.move,data.steps);
    for(const step of steps){
      if(was.manualCommit)(next.history??=[]).push({game:structuredClone(next.game),stats:structuredClone(next.stats)});
      next.game=step;next.stats[seat].moves++;
    }
  }
  else if(op==='build'){
    next.game=applyBuild(was,seat,data.target,data.powerId??null);
    next.stats[seat].builds++;
  }else if(op==='power'){next.game=applyPower(was,seat,data.figure,data.target,data.powerId);if(!next.game.borrowedPower?.pending)next.stats[seat].powers++;}
  else if(op==='finishMove'){next.game=finishMove(was,seat);}
  else if(op==='commit'){next.game=commitTurn(was,seat);next.history=[];}
  else if(op==='undo'){
    if(!was.manualCommit||was.turn!==seat||!next.history?.length)throw Error('Нет действий для отмены.');
    const previous=next.history.pop();next.game=previous.game;next.stats=previous.stats;
  }else if(op==='resign'){
    // A resigned player's provisional actions never take effect. If someone
    // resigns while another player's turn is in draft, preserve legal undo
    // snapshots without ever restoring the eliminated player.
    const history=next.history??[];
    if(history.length&&(was.turn===seat||was.pendingMove?.pawnSeat===seat||was.pendingPower?.pawnSeat===seat)){
      next.game=applyResignation(history[0].game,seat);next.stats=history[0].stats;next.history=[];
    }else{
      next.game=applyResignation(was,seat);
      next.history=next.game.status==='ended'?[]:history.map(h=>({...h,game:applyResignation(h.game,seat)}));
    }
  }
  else throw Error('Неизвестное действие.');
  if(next.game.status==='ended'){
    next.phase='results';next.score[next.game.winner]++;
    next.result={winner:next.game.winner,reason:next.game.reason,stats:structuredClone(next.stats),endedAt:now};
    next.players.forEach(x=>x.rematch=false);
  }
  return next;
}
