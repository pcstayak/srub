import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyPlacement,applyMove,applyBuild,legalMoves,legalBuilds,finishMove,commitTurn} from '../public/rules.js';
import {pawnTurnControlModel} from '../public/ui/pawn-turn-controls.js';
import {readFile} from 'node:fs/promises';

function make(god='domovoy'){
 let s=newGame([{name:'A',god},{name:'B',god:'leshy'}],0,{manualCommit:true});
 for(const id of ['-2,0','2,0','-1,-1','1,1'])s=applyPlacement(s,s.turn,id);
 return s;
}
const controls=(s,shown=s,viewer=0,interactive=true,history=1)=>pawnTurnControlModel(s,shown,viewer,interactive,history);
test('turn controls follow the actual pawn and appear only for its controller after movement',()=>{
 let s=make();assert.equal(controls(s),null);
 const dest=legalMoves(s,0,0)[0],m=applyMove(s,0,0,dest),c=m.board[dest];
 const ui=controls(m);
 assert.deepEqual(ui,{id:dest,height:c.height,x:50+(c.q+c.r/2)*18,y:50+c.r*16.84,undoEnabled:true,commitEnabled:false,finishMove:false,finishEnabled:false});
 assert.equal(controls(m,m,1),null);
 assert.equal(controls(s,m,0,false,0).undoEnabled,false);
 const b=applyBuild(m,0,legalBuilds(m).find(a=>!a.powerId).target);
 assert.equal(controls(b).id,dest);assert.equal(controls(b).commitEnabled,true);
 const next=commitTurn(b,0);assert.equal(controls(next,next,1),null);
});
test('optional second move offers construction on the pawn, then ordinary commit after building',()=>{
 let s=make('wolf');s=applyMove(s,0,0,legalMoves(s,0,0)[0]);
 assert.equal(controls(s).finishMove,true);assert.equal(controls(s).finishEnabled,true);
 const m=applyMove(s,0,0,legalMoves(s,0,0)[0]);
 assert.equal(controls(m).id,m.pendingMove.move);assert.equal(controls(m).finishMove,false);
 s=finishMove(s,0);assert.equal(controls(s).finishMove,false);assert.equal(controls(s).commitEnabled,false);
 s=applyBuild(s,0,legalBuilds(s).find(a=>!a.powerId).target);
 assert.equal(controls(s).commitEnabled,true);
});
test('winning moves can be undone or committed at the winning pawn',()=>{
 const s=make(),from=s.positions[0][0],to=legalMoves(s,0,0)[0];
 s.board[from].height=2;s.board[to].height=3;
 const m=applyMove(s,0,0,to);
 assert.equal(m.pendingWinner,0);assert.equal(controls(m).height,3);
 assert.equal(controls(m).undoEnabled,true);assert.equal(controls(m).commitEnabled,true);
});
test('controls are rendered in the board, not the tablet',async()=>{
 const app=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
 const tablet=app.slice(app.indexOf('function matchPlayer('),app.indexOf('function matchOpponents('));
 assert.doesNotMatch(tablet,/undoTurn|commitTurn|finishMove|turn-controls/);
 assert.match(app,/\$\{pawnTurnControls\(state,displayState,bottomSeat,canAct,room.history\?\.length\?\?0\)\}/);
});
