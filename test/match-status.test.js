import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyPlacement,applyMove,applyBuild,legalMoves,legalBuilds,commitTurn} from '../public/rules.js';
import {matchStatus,resultPresentation} from '../public/ui/match-status.js';
import {translate} from '../public/i18n.js';
const en=s=>translate('en',s);
const players=n=>Array.from({length:n},(_,i)=>({name:['Kai','Stas','Ola','Ira'][i],god:['domovoy','leshy','giant','wolf'][i]}));

test('persistent placement status names the actual placer and counts all four dolls',()=>{
  for(const n of [2,3,4]){
    let state=newGame(players(n),1,{manualCommit:true});
    for(let i=0;i<4;i++){
      const status=matchStatus(state,en);
      assert.equal(status.stage,'Placement '+(i+1)+'/4');
      assert.equal(status.name,state.players[state.turn].name);
      assert.equal(status.action,n===3&&i===3?'Placing the charcoal pawn':'Placing a pawn');
      const target=Object.keys(state.board).find(id=>!state.positions.flat().includes(id));
      state=applyPlacement(state,state.turn,target);
    }
    assert.equal(matchStatus(state,en).stage,'Turn 1');
    assert.equal(matchStatus(state,en).name,'Stas');
    assert.equal(matchStatus(state,en).action,'Move');
  }
});

test('status follows movement, building, commit and next actor',()=>{
  let state=newGame(players(2),0,{manualCommit:true});
  for(let i=0;i<4;i++)state=applyPlacement(state,state.turn,Object.keys(state.board).find(id=>!state.positions.flat().includes(id)));
  const figure=[0,1].find(f=>legalMoves(state,state.turn,f).length);
  state=applyMove(state,state.turn,figure,legalMoves(state,state.turn,figure)[0]);
  assert.equal(matchStatus(state,en).action,'Construction');
  state=applyBuild(state,state.turn,legalBuilds(state,state.turn)[0].target);
  assert.equal(matchStatus(state,en).action,'End turn');
  state=commitTurn(state,state.turn);
  assert.equal(matchStatus(state,en).stage,'Turn 2');
  assert.equal(matchStatus(state,en).name,'Stas');
});

test('optional extra actions and uncommitted victory have distinct status labels',()=>{
  const state={...newGame(players(4)),status:'playing',turn:3,phase:'move',pendingMove:{figure:0}};
  assert.equal(matchStatus(state,en).action,'Move or build');
  state.phase='build';state.pendingMove.actions=[{kind:'build'}];
  assert.equal(matchStatus(state,en).action,'Build or end turn');
  state.phase='commit';state.pendingWinner=3;
  assert.equal(matchStatus(state,en).action,'Confirm victory');
  state.status='ended';
  assert.deepEqual(matchStatus(state,en),{stage:'Match finished',name:'',action:''});
});

test('finished match uses the named winner for every viewer and tracks unanimous votes',()=>{
  const room={players:players(3),result:{winner:1}};
  room.players[0].rematch=true;
  const first=resultPresentation(room,0,false,en),other=resultPresentation(room,2,false,en);
  assert.equal(first.title,'Stas wins!');
  assert.equal(other.title,first.title);
  assert.equal(first.votes,1);
  assert.equal(first.total,3);
  assert.equal(first.button,'Cancel vote');
  assert.equal(other.button,'Rematch');
  assert.equal(resultPresentation(room,0,true,en).button,'Rematch');
});
