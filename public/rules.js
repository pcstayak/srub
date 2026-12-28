// Srub v0.4: core phases, generic board/effects/power dispatch.
import {CREATURES} from './creatures/catalog.js';
import {DIRS,key,adjacent,createBoard,occupiedBy,heights,actionAt} from './engine/board.js';
import {effectsAt,isBlockedByEffect,expireEffects} from './engine/status-effects.js';
import {createPowerStates,powerInfo,enumerateBuildActions,modifyMoveOptions,runBuildAction,dispatchPowerEvent} from './engine/power-engine.js';
export {CREATURES,DIRS,key,adjacent,createBoard,occupiedBy,heights,actionAt,effectsAt,powerInfo};
export function newGame(players,startSeat=0,{manualCommit=false}={}){
  if(startSeat!==0&&startSeat!==1)throw Error('Недопустимый первый игрок.');
  return {manualCommit,board:createBoard(),positions:[[],[]],players,powerStates:createPowerStates(players),effects:[],startSeat,turn:startSeat,turnNumber:1,winner:null,last:null,pendingMove:null,placementCount:0,status:players.length===2?'placing':'waiting',phase:'placement'};
}
export function legalPlacements(state,seat=state.turn){
  if(state.status!=='placing'||state.turn!==seat||state.positions[seat].length>=2)return [];
  return Object.keys(state.board).filter(id=>!occupiedBy(state,id)&&!state.board[id].roof&&state.board[id].height===0);
}
export function applyPlacement(state,seat,target){
  if(!legalPlacements(state,seat).includes(target))throw Error('Нельзя поставить духа на эту клетку.');
  const next=structuredClone(state);
  next.positions[seat].push(target);next.placementCount++;
  if(next.placementCount===4){next.status='playing';next.phase='move';next.turn=next.startSeat;dispatchPowerEvent('onTurnStart',next,next.turn);}
  else next.turn=1-seat;
  return next;
}
function availableBuilds(state,seat,position,freeFrom=null){
  const normalBuilds=Object.keys(state.board).filter(id=>adjacent(position,id)&&!state.board[id].roof&&!isBlockedByEffect(state,seat,id,'build')&&(!occupiedBy(state,id)||id===freeFrom)).map(id=>actionAt(state,id));
  return enumerateBuildActions({state,seat,position,freeFrom,normalBuilds});
}
// Structures have no owner. A tile's height/ruin state, occupancy and explicit
// movement effects are the only base movement restrictions.
function baseMoveBlock(state,seat,from,dest){
  const c=state.board[dest];
  if(!c||!adjacent(from,dest))return 'not-adjacent';
  if(c.roof)return 'ruin';
  if(occupiedBy(state,dest))return 'occupied';
  if(isBlockedByEffect(state,seat,dest,'move'))return 'effect';
  if(c.height>state.board[from].height+1)return 'climb';
  return null;
}
function movesRaw(state,seat,figure){
  const from=state.positions[seat]?.[figure];if(!from)return [];
  const [q,r]=from.split(',').map(Number);
  const moves=DIRS.map(([dq,dr])=>key(q+dq,r+dr)).filter(dest=>!baseMoveBlock(state,seat,from,dest));
  return modifyMoveOptions({state,seat,figure,from,moves});
}
export function isWinningMove(state,seat,figure,dest){
  const from=state.positions[seat]?.[figure];
  return Boolean(from&&state.board[from].height===2&&state.board[dest]?.height===3&&movesRaw(state,seat,figure).includes(dest));
}
export function legalMoves(state,seat=state.turn,figure=0){
  if(state.status!=='playing'||state.phase!=='move'||state.turn!==seat)return [];
  return movesRaw(state,seat,figure).filter(dest=>isWinningMove(state,seat,figure,dest)||availableBuilds(state,seat,dest,state.positions[seat][figure]).length>0);
}
// Shared explanation for invalid taps or drops. Check the exact legal move
// list first, including winning moves that bypass the construction requirement.
export function moveBlockReason(state,seat,figure,dest){
  if(state.status!=='playing'||state.phase!=='move'||state.turn!==seat)return 'Сейчас нельзя перемещать духа.';
  const from=state.positions[seat]?.[figure];
  if(!from)return 'Сначала выберите своего духа.';
  if(legalMoves(state,seat,figure).includes(dest))return null;
  const block=baseMoveBlock(state,seat,from,dest);
  if(block==='climb'&&state.board[dest]?.height===3){
    return 'В готовую избу можно вселиться только со второго яруса соседнего сруба.';
  }
  const messages={
    'not-adjacent':'Перейти можно только на соседнюю клетку.',
    ruin:'Руины недоступны для перехода.',
    occupied:'На этой клетке уже стоит дух.',
    effect:'Клетка временно закрыта способностью.',
    climb:'Подниматься можно только на один ярус за ход.',
  };
  if(block)return messages[block];
  if(!movesRaw(state,seat,figure).includes(dest))return 'Переход недоступен из-за способности.';
  return 'После этого перехода не останется доступного строительства.';
}
export function legalBuilds(state,seat=state.turn){
  if(state.status!=='playing'||state.phase!=='build'||state.turn!==seat||!state.pendingMove)return [];
  return availableBuilds(state,seat,state.pendingMove.move);
}
export function canTurn(state,seat){return [0,1].some(figure=>legalMoves(state,seat,figure).length>0);}
export function applyMove(state,seat,figure,move){
  if(state.status!=='playing'||state.phase!=='move'||state.turn!==seat)throw Error('Сейчас нельзя перемещать духа.');
  if(figure!==0&&figure!==1)throw Error('Выберите своего духа.');
  if(!legalMoves(state,seat,figure).includes(move))throw Error('Недопустимый переход.');
  const next=structuredClone(state),from=next.positions[seat][figure];
  next.positions[seat][figure]=move;
  const record={seat,figure,from,move,path:[from,move],action:null,turnNumber:state.turnNumber};
  if(isWinningMove(state,seat,figure,move)){
    if(next.manualCommit){next.pendingMove=record;next.pendingWinner=seat;next.phase='commit';}else{next.last=record;next.status='ended';next.phase='ended';next.winner=seat;next.reason='height';next.pendingMove=null;}
  }else{
    next.pendingMove=record;next.phase='build';
    dispatchPowerEvent('onMove',next,seat,{move:record});
  }
  return next;
}
export function applyBuild(state,seat,target,powerId=null){
  if(state.status!=='playing'||state.phase!=='build'||state.turn!==seat)throw Error('Сейчас нельзя строить.');
  if(powerId!==null&&typeof powerId!=='string')throw Error('Неизвестная способность.');
  const action=legalBuilds(state,seat).find(a=>a.target===target&&(a.powerId??null)===powerId);
  if(!action)throw Error('Недопустимое строительство или способность.');
  const next=structuredClone(state);
  runBuildAction(next,seat,action);
  dispatchPowerEvent('onBuild',next,seat,{action});
  next.pendingMove={...next.pendingMove,action,actions:[...(next.pendingMove.actions??[]),action]};
  if(next.manualCommit){next.phase='commit';return next;}
  return finishTurn(next,seat);
}
export function canCommit(state,seat=state.turn){
  return state.status==='playing'&&state.turn===seat&&state.phase==='commit';
}
export function commitTurn(state,seat){
  if(!canCommit(state,seat))throw Error('Завершите ход перед подтверждением.');
  return finishTurn(structuredClone(state),seat);
}
function finishTurn(next,seat){
  next.last=next.pendingMove;next.pendingMove=null;
  if(next.pendingWinner!=null){
    next.winner=next.pendingWinner;delete next.pendingWinner;
    next.status='ended';next.phase='ended';next.reason='height';return next;
  }
  next.phase='move';dispatchPowerEvent('onTurnEnd',next,seat);
  next.turn=1-seat;next.turnNumber++;
  expireEffects(next);
  dispatchPowerEvent('onTurnStart',next,next.turn);
  if(!canTurn(next,next.turn)){
    next.status='ended';next.phase='ended';next.winner=seat;next.reason='blocked';
  }
  return next;
}
export function applyResignation(state,seat){
  if(!['playing','placing'].includes(state.status))throw Error('Игра не началась или уже окончена.');
  return {...state,status:'ended',phase:'ended',winner:1-seat,reason:'resign',pendingMove:null};
}
