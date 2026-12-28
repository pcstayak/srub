// Core rules; powers and pawn ownership are independent data-driven modules.
import {CREATURES} from './creatures/catalog.js';
import {DIRS,key,adjacent,createBoard,occupiedBy,heights,actionAt} from './engine/board.js';
import {effectsAt,isBlockedByEffect,expireEffects} from './engine/status-effects.js';
import {createPowerStates,powerInfo,enumerateBuildActions,enumeratePowerActions,modifyMoveOptions,runBuildAction,runPowerAction,dispatchPowerEvent,borrowedPower} from './engine/power-engine.js';
import {neutralSeat,pawnCount,activeSeats,nextActiveSeat,pawnRef,controlledPawns} from './engine/pawns.js';
import {waterArrival} from './powers/water.js';
import {consumeMushroom,beginPawnTurn,endPawnTurn} from './engine/mushrooms.js';
export {CREATURES,DIRS,key,adjacent,createBoard,occupiedBy,heights,actionAt,effectsAt,powerInfo,pawnRef,controlledPawns,neutralSeat,pawnCount};
export function newGame(players,startSeat=0,{manualCommit=false}={}){
  if(!Number.isInteger(startSeat)||startSeat<0||startSeat>=players.length||players.length<2||players.length>4)throw Error('Недопустимый первый игрок.');
  return {manualCommit,board:createBoard(),positions:Array.from({length:players.length===3?4:players.length},()=>[]),players,powerStates:createPowerStates(players),effects:[],pawnEffects:[],eliminated:[],startSeat,turn:startSeat,turnNumber:1,winner:null,last:null,pendingMove:null,pendingPower:null,placementCount:0,status:'placing',phase:'placement'};
}
export function legalPlacements(state,seat=state.turn){
  if(state.status!=='placing'||state.turn!==seat)return [];
  return Object.keys(state.board).filter(id=>!occupiedBy(state,id)&&!state.board[id].roof&&state.board[id].height===0);
}
export function applyPlacement(state,seat,target){
  if(!legalPlacements(state,seat).includes(target))throw Error('Нельзя поставить духа на эту клетку.');
  const next=structuredClone(state),owner=neutralSeat(next)!=null&&activeSeats(next).every(s=>next.positions[s].length>=pawnCount(next,s))?neutralSeat(next):seat;
  next.positions[owner].push(target);next.placementCount++;
  // Four pieces in every mode: 2+2, 1+1+1+neutral, 1+1+1+1.
  const total=activeSeats(next).reduce((n,s)=>n+pawnCount(next,s),0)+(neutralSeat(next)!=null?1:0);
  if(next.positions.flat().length>=total){next.status='playing';next.phase='move';next.turn=activeSeats(next).includes(next.startSeat)?next.startSeat:nextActiveSeat(next,next.startSeat);startTurn(next,next.turn);}
  else {next.turn=nextActiveSeat(next,seat);while(next.positions[next.turn].length>=pawnCount(next,next.turn)&&!activeSeats(next).every(s=>next.positions[s].length>=pawnCount(next,s)))next.turn=nextActiveSeat(next,next.turn);}
  return next;
}
function standardBuilds(state,seat,position,freeFrom=null,pawn=null){
  return Object.keys(state.board).filter(id=>adjacent(position,id)&&!state.board[id].roof&&!isBlockedByEffect(state,seat,id,'build',pawn)&&(!occupiedBy(state,id)||id===freeFrom)).map(id=>actionAt(state,id));
}
function availableBuilds(state,seat,position,freeFrom=null,pawn=null){
  return enumerateBuildActions({state,seat,position,freeFrom,normalBuilds:standardBuilds(state,seat,position,freeFrom,pawn),pawn});
}
function baseMoveBlock(state,seat,from,dest,pawn){
  const c=state.board[dest];
  if(!c||!adjacent(from,dest))return 'not-adjacent';
  if(c.roof)return 'ruin';
  if(occupiedBy(state,dest))return 'occupied';
  if(isBlockedByEffect(state,seat,dest,'move',pawn))return 'effect';
  if(c.height>state.board[from].height+1)return 'climb';
  return null;
}
// A legal target is the adjacent cell the player clicks. Its actual landing
// may be the far end of a paired pool. Movement limits count actions, not
// the number of cells traversed by an automatic passage.
function movesRaw(state,seat,figure){
  const pawn=pawnRef(state,seat,figure);if(!pawn)return [];
  const from=pawn.id,[q,r]=from.split(',').map(Number);
  const moves=DIRS.map(([dq,dr])=>key(q+dq,r+dr)).filter(dest=>!baseMoveBlock(state,seat,from,dest,pawn)).filter(entry=>{
    const landing=waterArrival(state,seat,from,entry,pawn);
    if(landing===null)return false;
    // For a multi-move power both the entered tile and the exit count as visited.
    return modifyMoveOptions({state,seat,figure,from,moves:[...new Set([entry,landing])]}).length===new Set([entry,landing]).size;
  });
  return moves;
}
export function isWinningMove(state,seat,figure,dest){
  const pawn=pawnRef(state,seat,figure),from=pawn?.id;
  const landing=from&&state.board[dest]?waterArrival(state,seat,from,dest,pawn):null;
  // A patron wins by elevating its own doll, never the shared or a borrowed doll.
  return Boolean(pawn?.seat===seat&&from&&state.board[from].height===2&&state.board[landing]?.height===3&&movesRaw(state,seat,figure).includes(dest));
}
function arrivalRecord(state,seat,figure,pawn,entry){
  const from=pawn.id,landing=waterArrival(state,seat,from,entry,pawn),prev=state.pendingMove;
  const path=[...(prev?.path??[from]),landing];
  const trail=prev?.trail||entry!==landing?[...(prev?.trail??prev?.path??[from]),entry,...(entry===landing?[]:[landing])]:undefined;
  return {seat,figure,pawnSeat:pawn.seat,pawnFigure:pawn.figure,from:prev?.from??from,move:landing,path,...(trail?{trail}:{}),action:null,turnNumber:state.turnNumber};
}
function landPawn(state,pawn,entry,landing,seat){
  state.positions[pawn.seat][pawn.figure]=landing;
  consumeMushroom(state,pawn,entry,seat);
  if(entry!==landing)consumeMushroom(state,pawn,landing,seat);
}
function remainingMoves(state,seat){return (powerInfo(state,seat)?.power.maxMoves??1)-(state.pendingMove?.path?.length?state.pendingMove.path.length-1:0);}
export function legalMoves(state,seat=state.turn,figure=0){
  if(state.status!=='playing'||state.phase!=='move'||state.turn!==seat||borrowedPower(state,seat)&&borrowedPower(state,seat).figure!==figure||state.pendingMove&&state.pendingMove.figure!==figure||remainingMoves(state,seat)<=0)return [];
  const pawn=pawnRef(state,seat,figure);if(!pawn)return [];
  return movesRaw(state,seat,figure).filter(dest=>{
    if(isWinningMove(state,seat,figure,dest))return true;
    const projected={...state,positions:state.positions.map(p=>[...p]),effects:[...state.effects],pawnEffects:[...(state.pawnEffects??[])]};
    projected.pendingMove=arrivalRecord(state,seat,figure,pawn,dest);
    landPawn(projected,pawn,dest,projected.pendingMove.move,seat);
    if(availableBuilds(projected,seat,projected.pendingMove.move,null,pawn).length)return true;
    // Re-evaluate the actual next step, including a mushroom consumed on it.
    return remainingMoves(projected,seat)>0&&legalMoves(projected,seat,figure).length>0;
  });
}
// Breadth-first search through actual legal single-step states. Prefer a
// direct step whenever one is available, then the first shortest route in
// the stable hex direction order. Different paths can still be chosen by
// moving one step at a time, e.g. to consume or avoid a mushroom.
export function legalMoveRoutes(state,seat=state.turn,figure=0){
  const first=legalMoves(state,seat,figure);
  const routes=new Map(first.map(target=>[target,{target,steps:[target],winning:isWinningMove(state,seat,figure,target)}]));
  if(remainingMoves(state,seat)<=1)return [...routes.values()];
  const queue=first.map(target=>({state:applyMove(state,seat,figure,target),steps:[target]}));
  for(let i=0;i<queue.length;i++){
    const entry=queue[i];
    for(const target of legalMoves(entry.state,seat,figure)){
      const steps=[...entry.steps,target],winning=isWinningMove(entry.state,seat,figure,target);
      if(!routes.has(target))routes.set(target,{target,steps,winning});
      const next=applyMove(entry.state,seat,figure,target);
      if(next.status==='playing'&&next.phase==='move')queue.push({state:next,steps});
    }
  }
  return [...routes.values()];
}
export function moveBlockReason(state,seat,figure,dest){
  if(state.status!=='playing'||state.phase!=='move'||state.turn!==seat)return 'Сейчас нельзя перемещать духа.';
  const pawn=pawnRef(state,seat,figure),from=pawn?.id;
  if(!from)return 'Сначала выберите своего духа.';
  if(legalMoveRoutes(state,seat,figure).some(route=>route.target===dest))return null;
  const block=baseMoveBlock(state,seat,from,dest,pawn);
  if(block==='climb'&&state.board[dest]?.height===3)return 'В готовую избу можно вселиться только со второго яруса соседнего сруба.';
  const messages={'not-adjacent':'Перейти можно только на соседнюю клетку.',ruin:'Руины недоступны для перехода.',occupied:'На этой клетке уже стоит дух.',effect:'Клетка временно закрыта способностью.',climb:'Подниматься можно только на один ярус за ход.'};
  if(block)return messages[block];
  if(waterArrival(state,seat,from,dest,pawn)===null)return 'Выход из водоёма недоступен.';
  if(!movesRaw(state,seat,figure).includes(dest))return 'Переход недоступен из-за способности.';
  return 'После этого перехода не останется доступного строительства.';
}
export function legalBuilds(state,seat=state.turn){
  if(state.status!=='playing'||state.phase!=='build'||state.turn!==seat||!state.pendingMove)return [];
  const record=state.pendingMove;
  return availableBuilds(state,seat,record.move,null,{seat:record.pawnSeat??seat,figure:record.pawnFigure??record.figure});
}
function canMoveCore(state,seat){return controlledPawns(state,seat).some(p=>legalMoves(state,seat,p.actionFigure).length>0);}
function canCompleteCore(state,seat){
  if(canCommit(state,seat))return true;
  if(state.phase==='move')return canFinishMove(state,seat)||canMoveCore(state,seat);
  if(state.phase==='build')return legalBuilds(state,seat).length>0;
  return false;
}
// Before moving, a token can be aimed from a chosen controllable doll (or
// from any one when no doll was selected); after moving, use the acting doll.
// The acting doll retains its turn anchor even if consuming a mushroom
// transfers its control before the mandatory construction is performed.
function powerAnchors(state,seat,figure){
  const r=state.pendingMove;
  if(r){
    if(figure!=null&&figure!==r.figure)return [];
    const pawn={seat:r.pawnSeat??seat,figure:r.pawnFigure??r.figure,id:r.move,actionFigure:r.figure};
    return state.positions[pawn.seat]?.[pawn.figure]===pawn.id?[pawn]:[];
  }
  const borrowed=borrowedPower(state,seat);
  return controlledPawns(state,seat).filter(p=>(!borrowed||p.actionFigure===borrowed.figure)&&(figure==null||p.actionFigure===figure));
}
export function legalPowerActions(state,seat=state.turn,figure=null){
  if(state.status!=='playing'||state.turn!==seat||!['move','build','commit'].includes(state.phase)||!powerInfo(state,seat)?.power.actions||powerInfo(state,seat).remaining===0)return [];
  const actions=[];
  for(const pawn of powerAnchors(state,seat,figure)){
    const ctx={state,seat,position:pawn.id,pawn,normalBuilds:standardBuilds(state,seat,pawn.id,null,pawn)};
    for(const a of enumeratePowerActions(ctx)){
      const action={...a,figure:pawn.actionFigure,anchor:pawn.id,pawnSeat:pawn.seat,pawnFigure:pawn.figure};
      // Optional powers must not create an incomplete mandatory turn. A
      // protective mushroom may also make a previously trapped pawn usable.
      const projected=structuredClone(state);
      runPowerAction(projected,seat,action);
      const borrowed=borrowedPower(projected,seat);
      if(borrowed?.pending?legalPowerActions(projected,seat).length>0:
        a.passive&&projected.phase==='move'&&projected.pendingMove?canMoveCore(projected,seat):
        a.passive&&projected.phase==='build'&&projected.pendingMove?.actions?.length?legalBuilds(projected,seat).length>0:
        canCompleteCore(projected,seat))actions.push(action);
    }
  }
  return actions;
}
export function applyPower(state,seat,figure,target,powerId){
  if(!Number.isInteger(figure)||typeof powerId!=='string')throw Error('Недопустимая способность.');
  const action=legalPowerActions(state,seat,figure).find(a=>a.target===target&&a.powerId===powerId);
  if(!action)throw Error('Недопустимая способность.');
  const next=structuredClone(state);
  runPowerAction(next,seat,action);
  dispatchPowerEvent('onPower',next,seat,{action});
  next.pendingPower=action;
  return next;
}
export function canTurn(state,seat){return canMoveCore(state,seat)||legalPowerActions(state,seat).length>0;}
export function canFinishMove(state,seat=state.turn){return state.status==='playing'&&state.turn===seat&&!borrowedPower(state,seat)?.pending&&state.phase==='move'&&Boolean(state.pendingMove)&&availableBuilds(state,seat,state.pendingMove.move,null,{seat:state.pendingMove.pawnSeat??seat,figure:state.pendingMove.pawnFigure??state.pendingMove.figure}).length>0;}
export function finishMove(state,seat){
  if(!canFinishMove(state,seat))throw Error('Сначала переместите духа.');
  return {...state,phase:'build'};
}
export function applyMove(state,seat,figure,move){
  if(state.status!=='playing'||state.phase!=='move'||state.turn!==seat||borrowedPower(state,seat)?.pending)throw Error('Сейчас нельзя перемещать духа.');
  if(!legalMoves(state,seat,figure).includes(move))throw Error('Недопустимый переход.');
  const next=structuredClone(state),pawn=pawnRef(next,seat,figure);
  const record=arrivalRecord(state,seat,figure,pawn,move);
  landPawn(next,pawn,move,record.move,seat);
  if(isWinningMove(state,seat,figure,move)){
    if(next.manualCommit){next.pendingMove=record;next.pendingWinner=seat;next.phase='commit';}
    else{next.last=record;next.status='ended';next.phase='ended';next.winner=seat;next.reason='height';next.pendingMove=null;next.pendingPower=null;}
  }else{
    next.pendingMove=record;next.phase='build';
    dispatchPowerEvent('onMove',next,seat,{move:record});
    if(record.path.length-1<(powerInfo(next,seat).power.maxMoves??1)){
      next.phase='move';
      if(!legalMoves(next,seat,figure).length)next.phase='build';
    }
  }
  return next;
}
// One request can execute multiple legal steps, but the room keeps each
// snapshot so Undo, stats, effects and remote animation remain step-based.
export function applyMoveSequence(state,seat,figure,destination,steps=undefined){
  if(steps===undefined)steps=[destination];
  if(!Array.isArray(steps)||steps.length<1||steps.length>remainingMoves(state,seat)||steps.at(-1)!==destination||steps.some(id=>typeof id!=='string'))throw Error('Недопустимый переход.');
  const snapshots=[];
  for(const target of steps){
    state=applyMove(state,seat,figure,target);
    snapshots.push(state);
  }
  return snapshots;
}
export function applyBuild(state,seat,target,powerId=null){
  if(state.status!=='playing'||state.phase!=='build'||state.turn!==seat||borrowedPower(state,seat)?.pending)throw Error('Сейчас нельзя строить.');
  if(powerId!==null)throw Error('Способность применяется отдельно от строительства.');
  const action=legalBuilds(state,seat).find(a=>a.target===target);
  if(!action)throw Error('Недопустимое строительство или способность.');
  const next=structuredClone(state);
  runBuildAction(next,seat,action);dispatchPowerEvent('onBuild',next,seat,{action});
  next.pendingMove={...next.pendingMove,action,actions:[...(next.pendingMove.actions??[]),action]};
  if(next.manualCommit){
    if(next.pendingMove.actions.filter(a=>a.kind!=='power').length<(powerInfo(next,seat).power.maxBuilds??1)&&legalBuilds(next,seat).length)return next;
    next.phase='commit';return next;
  }
  return finishTurn(next,seat);
}
export function canCommit(state,seat=state.turn){
  return state.status==='playing'&&state.turn===seat&&!borrowedPower(state,seat)?.pending&&(state.phase==='commit'||state.phase==='build'&&Boolean(state.pendingMove?.actions?.some(a=>a.kind!=='power')));
}
export function commitTurn(state,seat){
  if(!canCommit(state,seat))throw Error('Завершите ход перед подтверждением.');
  return finishTurn(structuredClone(state),seat);
}
function startTurn(next,seat){
  expireEffects(next);beginPawnTurn(next,seat);dispatchPowerEvent('onTurnStart',next,seat);
}
function eliminate(state,seat){
  state.eliminated??=[];if(!state.eliminated.includes(seat))state.eliminated.push(seat);
  state.positions[seat]=[];
  if(state.borrowedPower?.sourceSeat===seat&&state.borrowedPower.pending)delete state.borrowedPower;
  state.effects=state.effects.filter(e=>e.expiresOnSeat!==seat);
  state.pawnEffects=(state.pawnEffects??[]).filter(e=>e.seat!==seat&&e.controller!==seat);
}
function endIfOne(next,reason){
  const survivors=activeSeats(next);
  if(survivors.length===1){next.status='ended';next.phase='ended';next.winner=survivors[0];next.reason=reason;next.pendingMove=null;next.pendingPower=null;delete next.pendingWinner;return true;}
  return false;
}
function advanceTurn(next,seat){
  let previous=seat;next.skipped=[];
  while(true){
    next.turn=nextActiveSeat(next,previous);next.turnNumber++;startTurn(next,next.turn);
    if(canTurn(next,next.turn))return next;
    // Possession cannot instantly eliminate the sole pawn's owner before its
    // temporary controller has had a turn. That owner skips instead.
    if(!controlledPawns(next,next.turn).length&&next.positions[next.turn].length&&
       next.pawnEffects.some(e=>e.kind==='possession'&&e.seat===next.turn)){
      next.skipped.push(next.turn);endPawnTurn(next,next.turn);previous=next.turn;continue;
    }
    eliminate(next,next.turn);if(endIfOne(next,'blocked'))return next;
    previous=next.turn;
  }
}
function finishTurn(next,seat){
  delete next.borrowedPower;
  next.last=next.pendingMove;next.pendingMove=null;next.pendingPower=null;
  if(next.pendingWinner!=null){next.winner=next.pendingWinner;delete next.pendingWinner;next.status='ended';next.phase='ended';next.reason='height';return next;}
  next.phase='move';dispatchPowerEvent('onTurnEnd',next,seat);endPawnTurn(next,seat);
  return advanceTurn(next,seat);
}
export function applyResignation(state,seat){
  if(!['playing','placing'].includes(state.status)||state.eliminated?.includes(seat))throw Error('Игра не началась или уже окончена.');
  const next=structuredClone(state);next.eliminated??=[];eliminate(next,seat);
  if(endIfOne(next,'resign'))return next;
  if(next.status==='placing'){
    const total=activeSeats(next).reduce((n,s)=>n+pawnCount(next,s),0)+(neutralSeat(next)!=null?1:0);
    if(next.positions.flat().length>=total){next.status='playing';next.phase='move';next.turn=activeSeats(next).includes(next.startSeat)?next.startSeat:nextActiveSeat(next,next.startSeat);startTurn(next,next.turn);return next;}
    if(seat===state.turn)next.turn=nextActiveSeat(next,seat);
    while(next.positions[next.turn].length>=pawnCount(next,next.turn)&&!activeSeats(next).every(s=>next.positions[s].length>=pawnCount(next,s)))next.turn=nextActiveSeat(next,next.turn);
    return next;
  }
  if(seat!==state.turn)return next;
  next.pendingMove=null;next.pendingPower=null;delete next.pendingWinner;delete next.borrowedPower;
  next.phase='move';return advanceTurn(next,seat);
}
