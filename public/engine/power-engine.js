import {CREATURES} from '../creatures/catalog.js';
import {POWERS} from '../powers/catalog.js';
import {applyStandardBuild} from './board.js';

export function createPowerStates(players){
  return players.map(p=>{
    const powerId=CREATURES[p.god]?.powerId;
    if(!powerId||!POWERS[powerId])throw Error('У персонажа нет действительной способности.');
    return {powerId,used:0};
  });
}
export function powerInfo(state,seat){
  const ps=state.powerStates?.[seat],power=POWERS[ps?.powerId];
  if(!power)return null;
  const remaining=power.maxUses==null?null:Math.max(0,power.maxUses-ps.used);
  return {power,remaining,used:ps.used,maxUses:power.maxUses};
}
export function powerAvailable(state,seat){
  const p=powerInfo(state,seat);return Boolean(p&&(p.remaining===null||p.remaining>0));
}
export function enumerateBuildActions(ctx){
  // Core construction never includes a token action.
  return powerInfo(ctx.state,ctx.seat)?.power.modifyBuildActions?.(ctx)??ctx.normalBuilds;
}
export function enumeratePowerActions(ctx){
  const info=powerInfo(ctx.state,ctx.seat);
  return powerAvailable(ctx.state,ctx.seat)?info.power.actions?.(ctx)??[]:[];
}
export function modifyMoveOptions(ctx){
  return powerInfo(ctx.state,ctx.seat)?.power.modifyMoves?.(ctx)??ctx.moves;
}
export function runBuildAction(state,seat,action){applyStandardBuild(state,action);}
export function runPowerAction(state,seat,action){
  const info=powerInfo(state,seat);
  if(!info||info.power.id!==action.powerId||!powerAvailable(state,seat))throw Error('Способность недоступна.');
  info.power.apply({state,seat,action});
  state.powerStates[seat].used++;
}
export function dispatchPowerEvent(event,state,seat,details={}){
  const hook=powerInfo(state,seat)?.power[event];
  if(hook)hook({state,seat,...details});
}
