// A legal local move can be drawn immediately while the server verifies it.
// The predicted state is presentation-only: never use it for requests or rules.
import {applyMove} from '../rules.js';

export function createMovePreview(state,seat,figure,destination,revision){
  try{
    return {revision,state:applyMove(state,seat,figure,destination)};
  }catch{
    return null;
  }
}

export function moveDisplayState(state,revision,preview){
  return preview&&preview.revision===revision?preview.state:state;
}
