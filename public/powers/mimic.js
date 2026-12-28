import {adjacent} from '../engine/board.js';
import {pawnController} from '../engine/pawns.js';
import {hasImmunity} from '../engine/status-effects.js';
import {basePowerInfo} from '../engine/power-engine.js';
export const mimic={
 id:'mimic',name:'Чужой облик',icon:'◈',maxUses:null,useLimitLabel:'1 раз за ход',
 description:'Один раз за ход выберите соседнего вражеского духа. Если у него есть жетон способности, примените её от лица своего духа: жетон исчезнет из запаса соперника. Пассивную способность можно заимствовать для этого хода. Боровик защищает от заимствования; способность другой Мары нельзя скопировать.',
 instructions:'Выберите жетон на планшете, затем соседнего духа. Для активной способности выберите её цель; пассивная начинает действовать сразу.',
 actionLabel:'Заимствовать способность',lastAction:'заимствовал(а) способность',
 actions({state,seat,position}){
   if(state.mimicTurn===state.turnNumber)return [];
   const actions=[];
   for(let owner=0;owner<state.players.length;owner++){
     if(owner===seat||state.eliminated.includes(owner))continue;
     const info=basePowerInfo(state,owner);
     if(!info||info.power.id==='mimic'||info.remaining===0)continue;
     const passive=Boolean(info.power.maxMoves||info.power.maxBuilds);
     if(info.power.maxMoves&&(state.pendingMove?.actions?.length||state.phase==='commit'||state.pendingMove?.path?.length>=3)||info.power.maxBuilds&&state.pendingWinner!=null)continue;
     if(!passive&&!info.power.actions)continue;
     for(let f=0;f<state.positions[owner].length;f++){
       const target=state.positions[owner][f];
       if(!adjacent(position,target)||pawnController(state,owner,f)===seat||hasImmunity(state,{seat:owner,figure:f}))continue;
       actions.push({kind:'power',target,powerId:'mimic',sourceSeat:owner,sourceFigure:f,sourcePower:info.power.id,passive});
     }
   }
   return actions;
 },
 apply({state,action}){
   state.mimicTurn=state.turnNumber;
   state.borrowedPower={powerId:action.sourcePower,sourceSeat:action.sourceSeat,sourceFigure:action.sourceFigure,figure:action.figure,pending:!action.passive,turn:state.turnNumber};
   // Borrowing a passive power can extend the current phase even if its
   // first core action has already occurred, before end-turn confirmation.
   const source=basePowerInfo(state,action.sourceSeat)?.power;
   if(source?.maxMoves&&state.phase==='build')state.phase='move';
   if(source?.maxBuilds&&state.phase==='commit'&&state.pendingWinner==null)state.phase='build';
 }
};
