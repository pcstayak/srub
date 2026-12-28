import {CREATURES,effectsAt,powerInfo,occupiedBy,legalBuilds,moveBlockReason} from './rules.js';
import {POWERS} from './powers/catalog.js';
import {ART,buildingLabel,constructionLabel} from './art/catalog.js';
import {createLobby,joinLobby,advanceRoom,roomAction} from './room-flow.js';
import {routeMarkers,routeEdges} from './art/route-markers.js';
import {translate,normalizeLocale,LOCALE_KEY} from './i18n.js';
import {createMovePreview,moveDisplayState} from './ui/move-preview.js';
import {actionablePawnTiles} from './ui/actionable-pawns.js';
import {ACTION_STYLE_KEY,normalizeActionStyle,turnActions,groupTurnActions,targetIntent} from './ui/turn-actions.js';
import {characterCard} from './ui/character-card.js';
import {renderCharacterTree,graphHasCharacter} from './ui/character-tree.js';
const DEMO=false; // Standalone demo build sets this to true.
const app=document.getElementById('app');
const dlg=document.getElementById('rulesDialog');
document.getElementById('rulesButton').onclick=()=>dlg.showModal();
for(const id of ['closeRules','understood'])document.getElementById(id).onclick=()=>dlg.close();
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let locale='ru',actionStyle='tile';
try{locale=normalizeLocale(localStorage.getItem(LOCALE_KEY));actionStyle=normalizeActionStyle(localStorage.getItem(ACTION_STYLE_KEY));}catch{}
const t=source=>translate(locale,source);
function renderChrome(){
  document.documentElement.lang=locale;
  document.title=t('Сруб — настольная дуэль');
  for(const el of document.querySelectorAll('[data-i18n]')){
    if(!el.dataset.i18n)el.dataset.i18n=el.textContent;
    el.textContent=t(el.dataset.i18n);
  }
  for(const el of document.querySelectorAll('[data-i18n-aria]'))el.setAttribute('aria-label',t(el.dataset.i18nAria));
  $('rulesPowers').innerHTML=Object.values(CREATURES).map(c=>{const p=POWERS[c.powerId];return `<div><b>${esc(t(c.name))} · ${esc(t(p.name))}</b><p>${esc(t(p.description))}</p><small>${p.maxUses===null?t('Без ограничения'):p.maxUses+t(' за партию')}</small></div>`;}).join('');
  for(const button of document.querySelectorAll('[data-language]'))button.setAttribute('aria-pressed',String(button.dataset.language===locale));
}
for(const button of document.querySelectorAll('[data-language]'))button.addEventListener('click',()=>{
  locale=normalizeLocale(button.dataset.language);
  try{localStorage.setItem(LOCALE_KEY,locale);}catch{}
  renderChrome();render();
});
renderChrome();
const invite=new URLSearchParams(location.search).get('code')?.toUpperCase()??'';
let name='', secondName='', codeInput=invite;
let session=null, room=null, state=null, revision=0, local=false, figure=null, selectedActionGroup=null, actionChoice=null, pending=false, error='', timer=null, countdownTimer=null, serverOffset=0, connection='online', epoch=0, treeSeat=null, cardId=null;
const SESSION_KEY='srub-v6-session';
let restoreState=null,movePreview=null;
function storeSession(){try{if(session)localStorage.setItem(SESSION_KEY,JSON.stringify(session));else localStorage.removeItem(SESSION_KEY);}catch{}}
function resetSelection(){figure=null;selectedActionGroup=null;actionChoice=null;}
function resetTreeView(){treeSeat=null;cardId=null;}
function charges(info){return info?.remaining===null?'∞':`${info?.remaining??0}/${info?.maxUses??0}`;}
function bind(id,event,fn){const el=$(id);if(el)el.addEventListener(event,fn);}
const description=id=>t(POWERS[CREATURES[id].powerId].description);
function renderLobby(){
  app.innerHTML=`<section class="lobby"><div class="intro"><h1>${t('Сруб')}</h1><div class="motif">✧</div><p class="intro-description">${t('Духи дома и леса спорят за покинутый хутор. Возводите избы, вселяйтесь в готовый дом и перекрывайте пути сопернику.')}</p><div class="lobby-map"><img src="${ART.preview}" alt="${t('Осенний берёзовый лес и покинутый хутор')}" draggable="false"></div></div>
  <section class="lobby-panel"><h2>${DEMO?t('Игра на одном устройстве'):t('Комната для двоих')}</h2><form id="entryForm">
  <label for="name">${DEMO?t('Первый игрок'):t('Ваше имя')}</label><input id="name" maxlength="24" ${DEMO?'':'required'} placeholder="${DEMO?t('Игрок 1'):t('Введите имя')}" value="${esc(name)}" autocomplete="nickname">
  ${DEMO?`<label for="secondName">${t('Второй игрок')}</label><input id="secondName" maxlength="24" placeholder="${t('Игрок 2')}" value="${esc(secondName)}"><p class="subtle">${t('Локальная версия: оба игрока выбирают персонажей и ходят по очереди на одном устройстве.')}</p>`:`<label for="joinCode">${t('Код комнаты (необязательно)')}</label><input id="joinCode" maxlength="6" autocapitalize="characters" placeholder="ABC234" value="${esc(codeInput)}" autocomplete="off"><p class="subtle">${t('Оставьте код пустым, чтобы создать комнату.')}</p>`}
  <button type="submit" id="enter" class="primary full" ${pending?'disabled':''}>${pending?t('Подключение…'):DEMO?t('Перейти в лобби'):codeInput?t('Войти по коду'):t('Создать комнату')}</button></form>
  ${DEMO?'':`<button class="secondary full local-link" id="local">${t('Пробная игра на одном устройстве')}</button>`}
  ${error?`<p class="error" role="alert">${esc(t(error))}</p>`:''}</section></section>`;
  bind('name','input',e=>{name=e.target.value;});
  bind('secondName','input',e=>{secondName=e.target.value;});
  bind('joinCode','input',e=>{codeInput=e.target.value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g,'');e.target.value=codeInput;$('enter').textContent=codeInput?t('Войти по коду'):t('Создать комнату');});
  bind('entryForm','submit',async e=>{
    e.preventDefault();if(pending)return;
    if(DEMO){startLocal();return;}
    error='';if(!name.trim()){error='Введите имя.';render();return;}
    if(codeInput&&codeInput.length!==6){error='Введите код из 6 символов.';render();return;}
    pending=true;renderLobby();
    try{const result=await request({op:codeInput?'join':'create',name,code:codeInput});local=false;session={code:result.code,auth:result.auth,seat:result.seat};storeSession();accept(result,true);}
    catch(e){error=e.message;}finally{pending=false;render();schedule();}
  });
  bind('local','click',startLocal);
}
function startLocal(){
  local=true;room=joinLobby(createLobby(name.trim().slice(0,24)||t('Игрок 1'),Math.random()<.5?0:1),secondName.trim().slice(0,24)||t('Игрок 2'));
  state=null;revision=0;error='';resetTreeView();resetSelection();render();
}
function connectionText(){return connection==='offline'?t('Нет связи. Восстанавливаем…'):pending?t('Сохраняем…'):'';}
function roomToolbar(){
  return `<div class="room-toolbar"><div><h2>${t('Комната')}${local?'':' '+esc(session.code)}</h2><span class="subtle">${t('Партия ')}${room.matchNumber} · ${local?t('На одном устройстве'):t('Онлайн')}</span></div><div class="button-row">${local?'':`<button class="quiet" id="copyCode">${t('Код')}</button><button class="quiet" id="copyLink">${t('Ссылка')}</button>`}<button class="quiet" id="exit">${t('Выйти')}</button></div></div>`;
}
function bindRoomToolbar(){
  bind('copyCode','click',()=>copy(session.code,'copyCode'));
  bind('copyLink','click',()=>copy(location.origin+'/?code='+session.code,'copyLink'));
  bind('exit','click',exitRoom);
}
function playerStatus(p,i){
  if(!p)return `<div class="room-seat empty"><div class="seat-avatar empty-avatar">?</div><div><b>${t('Свободное место')}</b><span>${t('Ждём второго игрока')}</span></div></div>`;
  return `<div class="room-seat ${p.ready?'ready':''}"><div class="seat-avatar ${p.god?CREATURES[p.god].color:''}">${p.god?`<img src="${ART.pawn[p.god]}" alt="">`:'⌂'}</div><div><b>${esc(p.name)}${!local&&i===session.seat?t(' (вы)'):''}</b><span>${p.god?t(CREATURES[p.god].name):t('Выбирает персонажа')}</span></div><span class="ready-label">${p.ready?t('Готов ✓'):t('Не готов')}</span></div>`;
}
function pickPanel(seat){
  const p=room.players[seat],other=room.players[1-seat],locked=p.ready||room.phase==='countdown';
  return `<section class="selection-panel"><h3>${local?esc(p.name):t('Ваши персонажи')}</h3><div class="god-picker arsenal">${p.unlocked.map(id=>{
    const g=CREATURES[id],taken=other?.god===id,chosen=p.god===id;
    return `<button type="button" class="god-choice ${chosen?'selected':''}" data-pick="${id}" data-seat="${seat}" aria-pressed="${chosen}" ${locked||taken||pending?'disabled':''}><div class="icon-art ${g.color}"><img src="${ART.pawn[id]}" alt=""></div><b>${t(g.name)}</b><small>${t(POWERS[g.powerId].name)}${taken?t(' · занят'):''}</small></button>`;
  }).join('')}</div><p class="power-preview">${p.god?esc(description(p.god)):t('Выберите одного из доступных персонажей.')}</p>
  <button class="quiet full arsenal-tree" data-tree="${seat}" ${room.phase==='countdown'?'disabled':''}>${t('Древо персонажей')}</button>
  <button class="${p.ready?'secondary':'primary'} full" data-ready="${seat}" ${pending||!p.god||room.players.length<2?'disabled':''}>${p.ready?t('Отменить готовность'):t('Готов')}</button></section>`;
}
function renderRoomLobby(){
  const countdown=room.phase==='countdown';
  app.innerHTML=`<section class="room-page">${roomToolbar()}${countdown?`<div class="countdown-box countdown-banner" role="status"><span>${t('Начало партии через')}</span><strong id="countdownNumber">${remainingSeconds()}</strong></div>`:''}<div class="room-layout"><div class="lobby-panel"><h2>${t('Выбор персонажей')}</h2><div class="selection-grid ${local?'local-picks':''}">${(local?[0,1]:[session.seat]).map(pickPanel).join('')}</div></div>
  <aside class="room-side"><div class="lobby-panel"><h3>${t('Участники')}</h3>${[0,1].map(i=>playerStatus(room.players[i],i)).join('')}
  ${!local&&room.players.length===1?`<div class="room-invite"><p class="subtle">${t('Передайте код второму игроку')}</p><strong>${esc(session.code)}</strong></div>`:''}
  ${countdown?'':`<p class="subtle room-hint">${t('Партия начнётся, когда оба игрока будут готовы.')}</p>`}</div></aside></div>
  ${connectionText()?'<p class="status-line" role="status">'+esc(connectionText())+'</p>':''}${error?'<p role="alert" class="error">'+esc(t(error))+'</p>':''}</section>`;
  bindRoomToolbar();
  for(const b of app.querySelectorAll('[data-pick]'))b.onclick=()=>{const seat=Number(b.dataset.seat),id=b.dataset.pick;submit('select',{god:room.players[seat].god===id?null:id},seat);};
  for(const b of app.querySelectorAll('[data-ready]'))b.onclick=()=>{const seat=Number(b.dataset.ready);submit('ready',{value:!room.players[seat].ready},seat);};
  bindTreeLinks();
  if(countdown)startCountdown();
}
function remainingSeconds(){return Math.max(0,Math.ceil((room.countdownEndsAt-(Date.now()+serverOffset))/1000));}
function startCountdown(){
  clearInterval(countdownTimer);
  countdownTimer=setInterval(()=>{
    if(room?.phase!=='countdown'){clearInterval(countdownTimer);return;}
    const el=$('countdownNumber'),seconds=remainingSeconds();if(el)el.textContent=seconds||'…';
    if(seconds>0)return;
    clearInterval(countdownTimer);
    if(local){room=advanceRoom(room);state=room.game;resetSelection();render();}
    else if(!pending)poll();
  },100);
}
const reasons={height:'Дух вселился в готовую избу.',blocked:'У соперника не осталось допустимых ходов.',resign:'Соперник сдался.'};
function renderResults(){
  const winner=room.result.winner,player=room.players[winner];
  app.innerHTML=`<section class="room-page">${roomToolbar()}<div class="results-heading"><img src="${ART.pawn[player.god]}" alt=""><div><h2>${esc(player.name)}${t(' — победа!')}</h2><p>${t(reasons[room.result.reason])}</p></div></div>
  <div class="room-layout"><section class="lobby-panel"><h3>${t('Итоги партии')}</h3><div class="stats-grid">${room.players.map((p,i)=>{
    const a=room.result.stats[i];return `<article class="result-player ${i===winner?'victor':''}"><div class="result-portrait"><img src="${ART.pawn[p.god]}" alt=""><div><b>${esc(p.name)}</b><span>${t(CREATURES[p.god].name)}</span></div></div><dl><div><dt>${t('Переходы')}</dt><dd>${a.moves}</dd></div><div><dt>${t('Строительство')}</dt><dd>${a.builds}</dd></div><div><dt>${t('Способности')}</dt><dd>${a.powers}</dd></div><div><dt>${t('Победы в комнате')}</dt><dd>${room.score[i]}</dd></div><div><dt>${t('Поражения в комнате')}</dt><dd>${room.score[1-i]}</dd></div></dl></article>`;
  }).join('')}</div><p class="subtle">${t('Очки и достижения будут добавлены вместе с системой профилей и развития.')}</p>
  <div class="button-row">${(local?[0,1]:[session.seat]).map(i=>`<button class="secondary" data-tree="${i}">${local?t('Древо: ')+esc(room.players[i].name):t('Моё древо персонажей')}</button>`).join('')}</div></section>
  <aside class="lobby-panel"><h3>${t('Реванш')}</h3><p class="subtle">${t('Оба игрока должны согласиться. Затем снова выберите персонажей.')}</p>${room.players.map((p,i)=>`<div class="vote-row"><span>${esc(p.name)}</span><b>${p.rematch?t('Согласен ✓'):t('Ожидает')}</b></div>`).join('')}
  ${(local?[0,1]:[session.seat]).map(i=>`<button class="${room.players[i].rematch?'secondary':'primary'} full vote-button" data-vote="${i}" ${pending?'disabled':''}>${room.players[i].rematch?t('Отменить голос'): t('Реванш')}${local?' · '+esc(room.players[i].name):''}</button>`).join('')}</aside></div>
  ${connectionText()?'<p class="status-line">'+esc(connectionText())+'</p>':''}${error?'<p role="alert" class="error">'+esc(t(error))+'</p>':''}</section>`;
  bindRoomToolbar();
  for(const b of app.querySelectorAll('[data-vote]'))b.onclick=()=>{const seat=Number(b.dataset.vote);submit('rematch',{value:!room.players[seat].rematch},seat);};
  bindTreeLinks();
}
function focusView(id){$(id)?.focus();}
function bindTreeLinks(){
  for(const b of app.querySelectorAll('[data-tree]'))b.onclick=()=>{
    const seat=Number(b.dataset.tree);
    if(!['lobby','results'].includes(room.phase)||(!local&&seat!==session.seat)||!room.players[seat])return;
    treeSeat=seat;cardId=null;render();focusView('treeTitle');
  };
}
function renderTree(){
  const p=room.players[treeSeat],back=room.phase==='results'?t('← К итогам'):t('← К выбору персонажей');
  app.innerHTML=`<section class="room-page">${roomToolbar()}<div class="lobby-panel tree-panel"><button class="quiet" id="backTree">${back}</button><h2 id="treeTitle" tabindex="-1">${t('Древо персонажей')}</h2><p class="subtle">${esc(p.name)} · ${t('Доступно персонажей: ')}${p.unlocked.length}</p>
  ${renderCharacterTree(p.unlocked,locale)}
  <p class="subtle">${t('Схема будущего развития. Новые узлы, очки, условия открытия и профили пока не введены.')}</p></div></section>`;
  const viewport=app.querySelector('.tree-viewport');if(viewport)viewport.scrollLeft=(viewport.scrollWidth-viewport.clientWidth)/2;
  bindRoomToolbar();
  bind('backTree','click',()=>{const seat=treeSeat;resetTreeView();render();app.querySelector('[data-tree="'+seat+'"]')?.focus();});
  for(const b of app.querySelectorAll('[data-card]'))b.onclick=()=>{
    const id=b.dataset.card;
    if(!graphHasCharacter(id)||!characterCard(id,locale))return;
    cardId=id;render();focusView('characterTitle');
  };
}
function renderCharacterCard(){
  const card=characterCard(cardId,locale);
  if(!card||!graphHasCharacter(cardId)){cardId=null;renderTree();return;}
  app.innerHTML=`<section class="room-page character-page">${roomToolbar()}
  <div class="character-container"><button class="quiet character-back" id="backCard">${t('← К древу')}</button>
  <article class="character-card ${esc(card.color)}" aria-labelledby="characterTitle">
    <header class="character-heading"><div><h2 id="characterTitle" tabindex="-1">${esc(card.name)}</h2><p>${esc(card.subtitle)}</p></div><span class="character-sigil" aria-hidden="true">${esc(card.symbol)}</span></header>
    <div class="character-content"><img class="character-portrait" src="${esc(card.portrait)}" width="752" height="1009" alt="${esc(card.portraitAlt)}" draggable="false">
      <div class="character-details">
        <section class="character-ability"><div class="character-ability-heading"><h3><span aria-hidden="true">${esc(card.powerIcon)}</span> ${esc(card.powerName)}</h3><span class="character-uses">${esc(card.powerUses)}</span></div><p>${esc(card.powerDescription)}</p></section>
        <section class="character-section character-lore"><h3>${t('В мире Сруба')}</h3><p>${esc(card.lore)}</p></section>
        <section class="character-section character-history"><h3>${t('Белорусские поверья')}</h3><p>${esc(card.history)}</p><a class="character-source" href="${esc(card.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(card.sourceLabel)}</a></section>
      </div>
    </div>
  </article></div></section>`;
  bindRoomToolbar();
  bind('backCard','click',()=>{const id=cardId;cardId=null;render();app.querySelector('[data-card="'+id+'"]')?.focus();});
}
function renderClosed(){
  app.innerHTML=`<section class="waiting"><h2>${t('Комната закрыта')}</h2><p class="subtle">${esc(room.players[room.closedBy]?.name??t('Игрок'))}${t(' вышел из комнаты.')}</p><button class="primary full" id="home">${t('На главную')}</button></section>`;
  bind('home','click',()=>{leave();render();});
}
async function request(data){
  let response;try{response=await fetch('/api/game',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),cache:'no-store',signal:AbortSignal.timeout(15000)});}catch{throw Error('Не удалось подключиться.');}
  let result;try{result=await response.json();}catch{throw Error('Сервер не отвечает.');}
  if(!response.ok){const e=Error(result.error||'Не удалось подключиться.');e.status=response.status;throw e;}return result;
}
function accept(result,force=false){
  if(!force&&room&&result.revision<revision)return false;
  if(!force&&room&&result.revision===revision&&room.phase==='game'&&result.room.phase==='countdown')return false;
  const phaseChanged=!room||result.room.phase!==room.phase;
  const changed=!room||result.revision!==revision||phaseChanged;
  if(changed)resetSelection();
  room=result.room;state=result.state;revision=result.revision;connection='online';serverOffset=result.serverTime-Date.now();
  if(phaseChanged||!['lobby','results'].includes(room.phase))resetTreeView();
  if(changed)error='';
  return changed;
}
function schedule(){
  clearTimeout(timer);if(!session||local||!room||room.phase==='closed'||document.hidden)return;
  const delay=room.phase==='countdown'?350:room.phase==='lobby'?1000:room.phase==='results'?1800:state?.turn===session.seat?12000:2000;
  timer=setTimeout(poll,delay);
}
let polling=false;
async function poll(){
  if(!session||local||pending||document.hidden||polling){schedule();return;}
  clearTimeout(timer);const marker=epoch;polling=true;
  try{
    const result=await request({op:'state',code:session.code,auth:session.auth});
    if(marker!==epoch||!session||local||pending)return;
    const wasOffline=connection!=='online';if(accept(result)||wasOffline)render();
  }catch(e){
    if(marker!==epoch||pending)return;
    if(e.status===404||e.status===403){leave();error=e.message;render();return;}
    if(connection!=='offline'){connection='offline';render();}
  }finally{polling=false;if(marker===epoch)schedule();}
}
async function submit(op,data={},actingSeat=null){
  if(pending)return false;
  // Commit the drop visually before removing its drag ghost. The server still
  // owns the real state, revision, turn and victory; inputs stay locked meanwhile.
  movePreview=op==='move'?createMovePreview(state,actingSeat??(local?state.turn:session.seat),data.figure,data.move,revision):null;
  actionChoice=null;pending=true;error='';clearTimeout(timer);render();
  if(local){
    try{
      const previousPhase=room.phase;
      room=roomAction(room,actingSeat??state?.turn??0,op,data);
      state=room.game;revision++;resetSelection();if(room.phase!==previousPhase||!['lobby','results'].includes(room.phase))resetTreeView();return true;
    }catch(e){error=e.message;return false;}finally{pending=false;movePreview=null;render();}
  }
  const marker=epoch;
  try{
    for(let attempt=0;attempt<3;attempt++){
      try{
        const result=await request({op,code:session.code,auth:session.auth,revision,...data});
        if(marker!==epoch)return false;accept(result);return true;
      }catch(e){
        if(marker!==epoch)return false;
        if(e.status===409){
          const fresh=await request({op:'state',code:session.code,auth:session.auth});
          if(marker!==epoch)return false;accept(fresh);
          // Safe, explicit lobby intents may retry after a concurrent change.
          if(attempt<2&&['select','ready','rematch','leave'].includes(op))continue;
        }else if(!e.status||e.status>=500){
          try{const fresh=await request({op:'state',code:session.code,auth:session.auth});if(marker===epoch)accept(fresh);}catch{connection='offline';}
        }
        throw e;
      }
    }
  }catch(e){if(marker===epoch)error=e.message;return false;}
  finally{if(marker===epoch){pending=false;movePreview=null;render();schedule();}}
}
function leave(){
  restoreState=null;movePreview=null;epoch++;clearTimeout(timer);clearInterval(countdownTimer);session=null;room=null;state=null;local=false;pending=false;revision=0;resetTreeView();serverOffset=0;resetSelection();storeSession();error='';connection='online';codeInput='';
  if(location.search)history.replaceState(null,'',location.pathname);
}
async function exitRoom(){
  if(pending)return;
  if(!confirm(local?t('Выйти из пробной игры?'):t('Выйти и закрыть комнату для обоих игроков?')))return;
  if(local||room.phase==='closed'||await submit('leave')){leave();render();}
}
async function copy(value,id){
  try{await navigator.clipboard.writeText(value);const el=$(id);if(el)el.textContent=t('Скопировано ✓');}catch{window.prompt(t('Скопируйте:'),value);}
}
// Drag and click share identical server-authoritative move validation.
let drag=null,suppressClickUntil=0;
// A fresh intentional pointer press clears the synthetic post-drag click guard.
document.addEventListener('pointerdown',()=>{suppressClickUntil=0;},true);
function clearDrag(){
  if(!drag)return;
  drag.ghost?.remove();drag.source?.classList.remove('dragging-source');
  for(const el of app.querySelectorAll('.drag-legal,.drag-over,.drag-winning'))el.classList.remove('drag-legal','drag-over','drag-winning');
  drag=null;
}
function beginDrag(e,owner,source){
  if(pending||actionChoice||e.button!==0||!e.isPrimary)return;
  clearDrag();
  const options=turnActions(state,true,owner.figure),model=groupTurnActions(options,actionStyle,selectedActionGroup);
  const valid=[...model.targets.keys()];
  if(!valid.length)return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,owner,source,valid,targets:model.targets,active:false,revision};
}
function tileAtPoint(e){return document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-cell]');}
function dragTarget(e){
  const el=tileAtPoint(e);
  return el&&drag?.valid.includes(el.dataset.cell)?el:null;
}
document.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  if(!drag.active&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7)return;
  if(!drag.active){
    drag.active=true;drag.source.classList.add('dragging-source');
    const g=CREATURES[state.players[drag.owner.seat].god];const ghost=document.createElement('div');
    ghost.className='drag-ghost '+g.color;ghost.innerHTML=`<img src="${ART.pawn[state.players[drag.owner.seat].god]}" alt="" draggable="false">`;
    document.body.append(ghost);drag.ghost=ghost;
    for(const el of app.querySelectorAll('[data-cell]'))if(drag.valid.includes(el.dataset.cell)){
      el.classList.add('drag-legal');
      if(drag.targets.get(el.dataset.cell)?.some(action=>action.winning))el.classList.add('drag-winning');
    }
  }
  e.preventDefault();
  drag.ghost.style.left=e.clientX+'px';drag.ghost.style.top=e.clientY+'px';
  for(const el of app.querySelectorAll('.drag-over'))el.classList.remove('drag-over');
  dragTarget(e)?.classList.add('drag-over');
},{passive:false});
document.addEventListener('pointerup',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const d=drag;if(!d.active){clearDrag();return;}
  const hovered=tileAtPoint(e)?.dataset.cell,target=dragTarget(e)?.dataset.cell;
  suppressClickUntil=performance.now()+350;
  if(d.revision!==revision||pending){clearDrag();return;}
  if(target){figure=d.owner.figure;selectTarget(d.targets,target);}
  else{clearDrag();figure=d.owner.figure;error=hovered&&hovered!==d.source.dataset.cell?moveBlockReason(state,state.turn,figure,hovered)??'':'';renderGame();}
});
document.addEventListener('pointercancel',clearDrag);
window.addEventListener('blur',clearDrag);
// The match is board-first. Persistent UI is limited to player identity,
// charges, turn state and a temporary experiment switch. Both targeting
// interfaces dispatch the same existing room operations.
function actionIcon(group,large=false){
  if(group==='build')return large?'<img src="'+ART.lastAction.build+'" alt="" draggable="false">':'+';
  if(group==='move')return '➜';
  if(group==='place')return '＋';
  const power=POWERS[group.slice(6)];
  return esc(power?.icon??'✦');
}
function groupName(group){
  if(group==='build')return t('Строительство');
  if(group==='move')return t('Переход');
  if(group==='place')return t('Поставить духа');
  return t(POWERS[group.slice(6)]?.name??'Способность');
}
function optionName(action){
  if(action.op==='build')return t(action.powerId?POWERS[action.powerId].actionLabel:constructionLabel(state.board[action.target]));
  if(action.winning)return t('Вселиться — победа');
  return groupName(action.group);
}
function chargePips(info){
  const label=esc(charges(info));
  if(info.remaining===null||info.maxUses>8)return '<span class="charge-count" aria-hidden="true">'+label+'</span>';
  return '<span class="charge-pips" aria-hidden="true">'+Array.from({length:info.maxUses},(_,n)=>'<i class="'+(n<info.remaining?'charged':'spent')+'"></i>').join('')+'</span>';
}
function actionDock(model){
  if(actionStyle!=='action'||model.groups.size<2)return '';
  return '<div class="action-dock" role="group" aria-label="'+t('Выбор действия')+'">'+[...model.groups.keys()].map(group=>'<button type="button" class="dock-action '+(model.selection===group?'chosen':'')+'" data-action-group="'+esc(group)+'" title="'+esc(groupName(group))+'" aria-label="'+esc(groupName(group))+'" aria-pressed="'+(model.selection===group)+'">'+actionIcon(group,true)+'</button>').join('')+'</div>';
}
function matchPlayer(p,i,model){
  const g=CREATURES[p.god],info=powerInfo(state,i),active=['placing','playing'].includes(state.status)&&state.turn===i;
  const you=!local&&i===session.seat;
  const powerLabel=esc(t(info.power.name)+' · '+charges(info));
  const placement=state.status==='placing'?'<span class="placement-pips" aria-label="'+esc(state.positions[i].length+'/2')+'">'+[0,1].map(n=>'<i class="'+(n<state.positions[i].length?'placed':'')+'"></i>').join('')+'</span>':'';
  return `<div class="match-player ${active?'active':''}" data-match-seat="${i}">
    <span class="match-turn-dot" aria-label="${t(active?'Сейчас ходит':'Ожидает')}" title="${t(active?'Сейчас ходит':'Ожидает')}"></span>
    <span class="match-avatar ${g.color}"><img src="${ART.pawn[p.god]}" alt="" draggable="false"></span>
    <div class="match-identity"><b title="${esc(p.name)}">${esc(p.name)}${you?' <span class="muted">'+t('(вы)')+'</span>':''}</b><small>${t(g.name)}</small></div>
    ${placement}${active?actionDock(model):''}
    <button type="button" class="match-power" data-power-info="${i}" aria-label="${powerLabel}" title="${powerLabel}"><span class="match-power-symbol">${esc(info.power.icon)}</span>${chargePips(info)}</button>
  </div>`;
}
function openPowerInfo(seat){
  const p=state?.players[seat];if(!p)return;
  const info=powerInfo(state,seat),dialog=$('abilityDialog');
  dialog.innerHTML=`<div class="dialog-top"><h2>${esc(t(info.power.name))}</h2><button class="quiet" id="closeAbility" aria-label="${t('Закрыть')}">✕</button></div><div class="ability-dialog-name"><img src="${ART.pawn[p.god]}" alt=""><div><b>${esc(t(CREATURES[p.god].name))}</b><small>${esc(charges(info))}</small></div></div><p>${esc(t(info.power.description))}</p>`;
  bind('closeAbility','click',()=>dialog.close());dialog.showModal();
}
function towerHTML(c){
  if(!c.height)return '';
  return `<img class="tower" src="${ART.building[c.roof?'roof':c.height]}" alt="" aria-hidden="true" draggable="false">`;
}
function tileHTML(id,c,ours,model,lastMarkers,displayState,actionableTiles){
  const owner=occupiedBy(displayState,id),g=owner?CREATURES[state.players[owner.seat].god]:null;
  const options=model.targets.get(id)??[];
  const canPlace=options.some(a=>a.op==='place'),canMove=options.some(a=>a.op==='move'),canBuild=options.some(a=>a.op==='build');
  const selectable=ours&&state.phase==='move'&&owner?.seat===state.turn;
  const actionable=actionableTiles.has(id),immobile=selectable&&!actionable;
  const effectList=effectsAt(state,id),effect=effectList[0];
  const win=options.some(a=>a.winning),powerOnly=canBuild&&options.every(a=>a.powerId);
  const selected=selectable&&owner.figure===figure;
  const markers=lastMarkers.get(id)??[],built=markers.some(m=>m.kind==='build');
  const justMoved=displayState.pendingMove?.move===id,choosing=actionChoice?.target===id;
  const classes=['tile',c.roof?'roofed':'',selectable?'selectable':'',actionable?'actionable-pawn':'',immobile?'immobile':'',canPlace?'placeable':'',canMove?'legal':'',canBuild?'buildable':'',win?'winning':'',selected?'selected':'',justMoved?'moving-figure':'',built?'last-build':'',effect?'effect-'+effect.kind:'',powerOnly?'power-target':'',options.length>1?'multiple-actions':'',choosing?'action-choice-target':''].filter(Boolean).join(' ');
  const label=[t(buildingLabel(c)),g?t(g.name):'',selectable?(immobile?t('Дух не может перейти'):t('Выбрать духа')):'',...options.map(optionName),...effectList.map(e=>t(e.label)),built?t('Последнее действие строительства'):''].filter(Boolean).join(', ');
  const markerFor=a=>a.op==='move'?(a.winning?'★':'•'):a.op==='place'?'＋':a.powerId?actionIcon(a.group):c.height===3?'×':c.height===2?'⌂':'+';
  const marker=options.length?`<span aria-hidden="true" class="action-marker ${canMove?'move-marker-v3':''} ${options.length>1?'multiple-markers':''}">${options.map(a=>`<span class="${a.powerId?'power-marker':''}">${markerFor(a)}</span>`).join('')}</span>`:'';
  return `<button class="${classes}" data-cell="${id}" data-height="${c.height}" style="left:${50+(c.q+c.r/2)*18}%;top:${50+c.r*16.84}%;--height:${c.height}" aria-label="${esc(label)}" ${!options.length&&!selectable?'aria-disabled="true"':''} ${options.length>1?'aria-haspopup="true" aria-expanded="'+choosing+'"':''}><span class="tile-surface"></span>${towerHTML(c)}${effect?.kind==='windfall'?`<img class="windfall-branches" src="${ART.effect.windfall}" alt="" aria-hidden="true" draggable="false">`:''}<span class="tile-body">${g?`<span class="pawn ${g.color}"><img src="${ART.pawn[state.players[owner.seat].god]}" alt="" draggable="false"></span>`:''}${marker}${effect?.kind==='ward'?`<img class="effect-emblem ward" src="${ART.effect.ward}" alt="" title="${esc(t(effect.label))}" draggable="false">`:''}${markers.length?`<span class="last-markers" aria-hidden="true">${markers.map(m=>`<img class="last-mark last-mark-${m.kind}" src="${ART.lastAction[m.kind]}" alt="" draggable="false">`).join('')}</span>`:''}</span></button>`;
}
function selectTarget(targets,id){
  const intent=targetIntent(targets,id);
  if(intent.kind==='commit'){submit(intent.action.op,intent.action.data);return;}
  if(intent.kind==='choose'){actionChoice={target:id,revision};error='';renderGame(true);}
}
function cancelChoice(restoreFocus=false){
  const target=actionChoice?.target;actionChoice=null;renderGame();
  if(restoreFocus&&target)app.querySelector('[data-cell="'+CSS.escape(target)+'"]')?.focus();
}
// An outside tap dismisses the choice without committing a different tile.
// Escape returns keyboard focus to the tile which opened the chooser.
document.addEventListener('click',e=>{
  if(actionChoice&&!e.target.closest('.tile-action-menu')){
    e.preventDefault();e.stopImmediatePropagation();cancelChoice();
  }
},true);
document.addEventListener('keydown',e=>{
  if(actionChoice&&e.key==='Escape'){e.preventDefault();cancelChoice(true);}
});
function menuHTML(choices){
  return `<div class="tile-action-menu" role="group" aria-label="${t('Выбор действия')}">${choices.map((a,i)=>`<button type="button" data-choice="${i}" class="tile-action-button ${a.powerId?'power-choice':''}" title="${esc(optionName(a))}" aria-label="${esc(optionName(a))}">${actionIcon(a.group,true)}</button>`).join('')}</div>`;
}
function positionChoice(){
  if(!actionChoice)return;
  const stage=app.querySelector('.board-stage'),menu=app.querySelector('.tile-action-menu'),tile=app.querySelector('[data-cell="'+CSS.escape(actionChoice.target)+'"]');
  if(!stage||!menu||!tile)return;
  const box=stage.getBoundingClientRect(),anchor=tile.getBoundingClientRect(),popup=menu.getBoundingClientRect(),gap=5;
  const clamp=(value,min,max)=>Math.max(min,Math.min(value,max));
  menu.style.left=clamp(anchor.left-box.left+(anchor.width-popup.width)/2,6,box.width-popup.width-6)+'px';
  const above=anchor.top-box.top-popup.height-gap;
  menu.style.top=clamp(above>=6?above:anchor.bottom-box.top+gap,6,box.height-popup.height-6)+'px';
}
window.addEventListener('resize',positionChoice);
function renderGame(focusChoice=false){
  clearDrag();
  const active=['placing','playing'].includes(state.status),ours=active&&(local||session.seat===state.turn),canAct=ours&&!pending;
  const allBuildActions=canAct?legalBuilds(state):[];
  const actionableTiles=actionablePawnTiles(state,canAct,allBuildActions);
  const model=groupTurnActions(turnActions(state,canAct,figure,allBuildActions),actionStyle,selectedActionGroup);
  selectedActionGroup=model.selection;
  let choices=actionChoice&&actionChoice.revision===revision&&canAct?model.targets.get(actionChoice.target)??[]:[];
  if(choices.length<2){actionChoice=null;choices=[];}
  const displayState=moveDisplayState(state,revision,movePreview);
  const displayLast=displayState.pendingMove??displayState.last;
  const lastMarkers=routeMarkers(displayLast),edges=routeEdges(displayLast);
  const bottomSeat=local?0:session.seat,topSeat=1-bottomSeat;
  const connectionLabel=local?t('Локально'):connection==='offline'?t('Нет связи. Восстанавливаем…'):pending?t('Сохраняем…'):t('Онлайн');
  const turnLabel=state.status==='placing'?t('Расстановка духов'):t('Ход ')+state.turnNumber;
  app.innerHTML=`<section class="game board-first-game"><div class="game-top match-toolbar"><div class="match-tools"><span class="match-turn-number" title="${esc(turnLabel)}" aria-label="${esc(turnLabel)}">${state.status==='placing'?'◈':'#'+state.turnNumber}</span><div class="action-style-switch" role="group" aria-label="${t('Режим выбора действия')}"><button type="button" data-action-style="tile" aria-pressed="${actionStyle==='tile'}" title="${t('Сначала клетка')}" ${pending?'disabled':''}>${t('Клетка')}</button><button type="button" data-action-style="action" aria-pressed="${actionStyle==='action'}" title="${t('Сначала действие')}" ${pending?'disabled':''}>${t('Действие')}</button></div></div><div class="match-meta"><span class="match-connection ${connection==='offline'?'offline':''} ${pending?'syncing':''}" aria-label="${esc(connectionLabel)}" title="${esc(connectionLabel)}"><i></i></span>${!local?`<span class="code-chip">${esc(session.code)}</span>`:''}<button class="quiet danger" id="resign" ${pending?'disabled':''}>${t('Сдаться')}</button></div></div>
  <div class="match-table">${matchPlayer(state.players[topSeat],topSeat,model)}
    <div class="board-wrap ${pending?'busy':''}"><div class="board-stage"><div class="board" aria-label="${t('Игровое поле')}">${Object.entries(state.board).map(([id,c])=>tileHTML(id,c,canAct,model,lastMarkers,displayState,actionableTiles)).join('')}<div class="route-edges" aria-hidden="true">${edges.map(edge=>`<span class="route-edge" data-from="${esc(edge.from)}" data-to="${esc(edge.to)}" style="left:${edge.x}%;top:${edge.y}%;--edge-angle:${edge.angle}deg"></span>`).join('')}</div></div>${choices.length?menuHTML(choices):''}${error?`<div class="board-error" role="alert">${esc(t(error))}</div>`:''}</div></div>
    ${matchPlayer(state.players[bottomSeat],bottomSeat,model)}</div></section>`;
  for(const tile of app.querySelectorAll('[data-cell]')){
    const id=tile.dataset.cell,owner=occupiedBy(state,id);
    tile.onclick=()=>{
      if(!canAct||pending||performance.now()<suppressClickUntil)return;
      if(state.phase==='move'&&owner?.seat===state.turn){figure=owner.figure;selectedActionGroup=null;error='';renderGame();}
      else if(model.targets.has(id))selectTarget(model.targets,id);
      else if(state.phase==='move'&&figure!==null){error=moveBlockReason(state,state.turn,figure,id)??'';renderGame();}
    };
    if(tile.classList.contains('selectable'))tile.onpointerdown=e=>beginDrag(e,owner,tile);
  }
  for(const button of app.querySelectorAll('[data-action-style]'))button.onclick=()=>{
    actionStyle=normalizeActionStyle(button.dataset.actionStyle);
    try{localStorage.setItem(ACTION_STYLE_KEY,actionStyle);}catch{}
    selectedActionGroup=null;actionChoice=null;error='';renderGame();
  };
  for(const button of app.querySelectorAll('[data-action-group]'))button.onclick=()=>{selectedActionGroup=button.dataset.actionGroup;actionChoice=null;error='';renderGame();};
  for(const button of app.querySelectorAll('[data-power-info]'))button.onclick=()=>openPowerInfo(Number(button.dataset.powerInfo));
  for(const button of app.querySelectorAll('[data-choice]'))button.onclick=()=>{
    if(pending||actionChoice?.revision!==revision)return;
    const action=choices[Number(button.dataset.choice)];if(action)submit(action.op,action.data);
  };
  positionChoice();if(focusChoice)app.querySelector('.tile-action-button')?.focus({preventScroll:true});
  bind('resign','click',()=>{if(!pending&&confirm(t('Вы точно хотите сдаться?')))submit('resign');});
}
function render(){clearDrag();clearInterval(countdownTimer);if(restoreState)renderRestore();else if(!room)renderLobby();else if(room.phase==='closed')renderClosed();else if(['lobby','results'].includes(room.phase)&&treeSeat!==null){if(cardId!==null)renderCharacterCard();else renderTree();}else if(room.phase==='results')renderResults();else if(room.phase==='game')renderGame();else renderRoomLobby();}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&session&&!local)poll();else clearTimeout(timer);});
function renderRestore(){
  if(restoreState.status==='loading'){app.innerHTML=`<p class="status-line">${t('Восстанавливаем партию…')}</p>`;return;}
  app.innerHTML=`<section class="waiting"><h2>${t('Не удалось восстановить партию')}</h2><p class="subtle">${t('Код и данные входа сохранены на этом устройстве. Проверьте связь и попробуйте ещё раз.')}</p><p class="error">${esc(t(restoreState.message))}</p><div class="button-row"><button class="primary" id="retry">${t('Повторить')}</button><button class="secondary" id="forget">${t('Начать другую игру')}</button></div></section>`;
  bind('retry','click',init);bind('forget','click',()=>{if(confirm(t('Забыть прежнюю партию?'))){leave();render();}});
}
async function init(){
  if(DEMO){document.querySelector('.brand').href='#';document.querySelector('.brand').onclick=e=>{e.preventDefault();if(!room||confirm(t('Выйти из пробной партии?'))){leave();render();}};render();return;}
  try{session=JSON.parse(localStorage.getItem(SESSION_KEY));}catch{}
  if(session?.auth&&session?.code&&(!invite||invite===session.code)){
    pending=true;restoreState={status:'loading'};render();
    try{const result=await request({op:'state',code:session.code,auth:session.auth});accept(result,true);schedule();}catch(e){
      if(e.status===404||e.status===403){session=null;storeSession();error=e.message;}
      else {
        pending=false;restoreState={status:'error',message:e.message};render();
        return;
      }
    }
    pending=false;restoreState=null;
  }else if(session){session=null;storeSession();}
  render();
}
init();
