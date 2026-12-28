// One presentation model for both interaction styles. The rule engine remains
// authoritative; each option carries the existing room operation and payload.
import {legalPlacements,legalMoves,legalBuilds,isWinningMove} from '../rules.js';

export const ACTION_STYLE_KEY='srub-action-style';
export const normalizeActionStyle=style=>style==='action'?'action':'tile';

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

export function groupTurnActions(options,style='tile',selectedGroup=null){
  const groups=new Map();
  for(const option of options){
    if(!groups.has(option.group))groups.set(option.group,[]);
    groups.get(option.group).push(option);
  }
  const selection=groups.has(selectedGroup)?selectedGroup:groups.keys().next().value??null;
  const visible=normalizeActionStyle(style)==='action'&&selection?groups.get(selection):options;
  const targets=new Map();
  for(const option of visible){
    if(!targets.has(option.target))targets.set(option.target,[]);
    targets.get(option.target).push(option);
  }
  return {groups,selection,targets};
}

// An ambiguous click/drop is a choice, never a committed move. In particular
// action-first only narrows the existing options, not rule-engine legality.
export function targetIntent(options,target){
  const choices=options.get(target)??[];
  if(choices.length===0)return {kind:'none'};
  if(choices.length===1)return {kind:'commit',action:choices[0]};
  return {kind:'choose',choices};
}
