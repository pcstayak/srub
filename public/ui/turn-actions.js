// Presentation-only legal-action model. Each option carries the existing,
// authoritative room operation and payload. A reserve token filters the
// action list; without one, placement/movement/construction remain default.
import {legalPlacements,legalMoves,legalBuilds,isWinningMove} from '../rules.js';
import {playablePowerTargets} from './power-tray.js';

export function turnActions(state,canAct,figure=null,buildActions){
  if(!canAct)return [];
  if(state.phase==='placement'){
    return legalPlacements(state).map(target=>({group:'place',target,op:'place',data:{target}}));
  }
  if(state.phase==='move'&&figure!==null){
    return legalMoves(state,state.turn,figure).map(target=>({
      group:'move',target,op:'move',winning:isWinningMove(state,state.turn,figure,target),data:{figure,move:target}
    }));
  }
  if(state.phase==='build'){
    return (buildActions??legalBuilds(state)).map(action=>({
      group:action.powerId?'power:'+action.powerId:'build',
      target:action.target,op:'build',kind:action.kind,powerId:action.powerId??null,
      data:{target:action.target,powerId:action.powerId??null}
    }));
  }
  return [];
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
