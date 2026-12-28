import {test} from 'node:test';
import assert from 'node:assert/strict';
import {remotePawnMoves} from '../public/ui/remote-motion.js';
const state={status:'playing',turn:0,positions:[['-2,0','-1,-1'],['2,0','1,1']],pendingMove:null,last:null};
test('spectators see each moved pawn, including coalesced double moves, not their own actions',()=>{
 const after=structuredClone(state);after.positions[0][0]='0,0';after.pendingMove={seat:0,figure:0,path:['-2,0','-1,0','0,0']};
 assert.deepEqual(remotePawnMoves(state,after,1),[{seat:0,figure:0,from:'-2,0',to:'0,0',path:['-2,0','-1,0','0,0']}]);
 assert.deepEqual(remotePawnMoves(state,after,0),[]);
 assert.deepEqual(remotePawnMoves(after,state,1),[{seat:0,figure:0,from:'0,0',to:'-2,0',path:['0,0','-1,0','-2,0']}]);
});
test('build, placement, and removed pawns do not animate; shared and possessed pawns animate by owner identity',()=>{
 assert.deepEqual(remotePawnMoves(state,{...state,board:{a:1}},1),[]);
 assert.deepEqual(remotePawnMoves({...state,status:'placing'},state,1),[]);
 assert.deepEqual(remotePawnMoves(state,{...state,positions:[[],state.positions[1]]},1),[]);
 const after={...state,positions:[state.positions[0],['1,0','1,1']],pendingMove:{seat:0,figure:12,pawnSeat:1,pawnFigure:0,path:['2,0','1,0']}};
 assert.deepEqual(remotePawnMoves(state,after,1),[{seat:1,figure:0,from:'2,0',to:'1,0',path:['2,0','1,0']}]);
});
