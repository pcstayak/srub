// Presentation-only legal-action model. Each option carries the existing,
// authoritative room operation and payload. A reserve token filters the
// action list; without one, placement/movement/construction remain default.
import {legalPlacements,legalMoveRoutes,legalBuilds,legalPowerActions,powerInfo} from '../rules.js';
import {playablePowerTargets} from './power-tray.js';

export function turnActions(state,canAct,figure=null,buildActions){
  if(!canAct)return [];
  if(state.phase==='placement'){
    return legalPlacements(state).map(target=>({group:'place',target,op:'place',data:{target}}));
  }
  const core=state.borrowedPower?.pending?[]:state.phase==='move'&&figure!==null?legalMoveRoutes(state,state.turn,figure).map(({target,steps,winning})=>({
    group:'move',target,op:'move',winning,data:{figure,move:target,...(steps.length>1?{steps}:{})}
  })):state.phase==='build'?(buildActions??legalBuilds(state)).map(action=>({
    group:'build',target:action.target,op:'build',kind:action.kind,powerId:null,data:{target:action.target,powerId:null}
  })):[];
  const seen=new Set();
  const tokens=legalPowerActions(state,state.turn,state.pendingMove?.figure??state.borrowedPower?.figure??(powerInfo(state,state.turn)?.power.targetSelf?null:figure)).filter(a=>{
    if(seen.has(a.target))return false;seen.add(a.target);return true;
  }).map(a=>({group:'power:'+a.powerId,target:a.target,op:'power',kind:a.kind,powerId:a.powerId,sourcePower:a.sourcePower,data:{figure:a.figure,target:a.target,powerId:a.powerId}}));
  return [...core,...tokens];
}

export function targetMap(options){
  const targets=new Map();
  for(const option of options){
    if(!targets.has(option.target))targets.set(option.target,[]);
    targets.get(option.target).push(option);
  }
  return targets;
}

export function targetingModel(options,selectedPower=null){
  const visible=selectedPower?playablePowerTargets(options,selectedPower):options.filter(option=>!option.powerId);
  return {targets:targetMap(visible),powerTargets:targetMap(options.filter(option=>option.powerId))};
}

// Never commit an ambiguous option silently. Existing movement and powers
// each yield exactly one action per target after choosing the piece.
export function targetIntent(targets,target){
  const choices=targets.get(target)??[];
  if(choices.length===0)return {kind:'none'};
  if(choices.length===1)return {kind:'commit',action:choices[0]};
  return {kind:'choose',choices};
}
