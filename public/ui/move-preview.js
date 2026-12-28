// A legal local move can be drawn immediately while the server verifies it.
// The predicted state is presentation-only: never use it for requests or rules.
import {applyMoveSequence,applyBuild,applyPower} from '../rules.js';

export function createMovePreview(state,seat,figure,destination,revision,steps){
  try{
    return {revision,state:applyMoveSequence(state,seat,figure,destination,steps).at(-1)};
  }catch{
    return null;
  }
}

export function createBuildPreview(state,seat,target,powerId,revision){
  try{
    return {revision,state:applyBuild(state,seat,target,powerId)};
  }catch{
    return null;
  }
}

export function createPowerPreview(state,seat,figure,target,powerId,revision){
  try{return {revision,state:applyPower(state,seat,figure,target,powerId)};}catch{return null;}
}

export function moveDisplayState(state,revision,preview){
  return preview&&preview.revision===revision?preview.state:state;
}
