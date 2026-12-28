import {createRoomRealtime,roomSyncDelay} from './ui/realtime-room.js';
import {createRemoteMotion} from './ui/remote-motion.js';
import {CREATURES,effectsAt,powerInfo,occupiedBy,legalBuilds,moveBlockReason,controlledPawns,neutralSeat,pawnCount} from './rules.js';
import {POWERS} from './powers/catalog.js';
import {ART,buildingLabel,constructionLabel,constructionArt,opponentTabletMaterial} from './art/catalog.js';
import {createLobby,joinLobby,advanceRoom,roomAction,availableCharacters} from './room-flow.js';
import {routeMarkers,routeEdges} from './art/route-markers.js';
import {translate,normalizeLocale,LOCALE_KEY} from './i18n.js';
import {createMovePreview,createBuildPreview,createPowerPreview,moveDisplayState} from './ui/move-preview.js';
import {actionablePawnTiles} from './ui/actionable-pawns.js';
import {turnActions,targetingModel,targetIntent} from './ui/turn-actions.js';
import {powerTray,playablePowerTargets} from './ui/power-tray.js';
import {playerOrder,matchPerspective} from './ui/player-perspective.js';
import {createBoardFocus} from './ui/board-focus.js';
import {createHoverCard} from './ui/hover-card.js';
import {pawnEffectsAt,playerEffectsAt,pawnUnavailable} from './ui/pawn-status.js';
import {announcementSnapshot,announcementEvents,placementAnnouncement,turnAnnouncement,turnHaptic,createAnnouncements} from './ui/match-announcements.js';
import {matchStatus,resultPresentation} from './ui/match-status.js';
import {pawnTurnControlModel} from './ui/pawn-turn-controls.js';
import {characterCard} from './ui/character-card.js';
import {renderCharacterTree,graphHasCharacter,waterBalance} from './ui/character-tree.js';
import {STARTER_IDS,WATER_LABELS,progressionNode,unlockStatus} from './creatures/progression.js';
const DEMO=false; // Standalone demo build sets this to true.
const app=document.getElementById('app');
const matchRoot=document.getElementById('matchRoot');
const hoverCard=createHoverCard({root:matchRoot,doc:document,contentFor:matchHoverContent});
const dlg=document.getElementById('rulesDialog');
document.getElementById('rulesButton').onclick=()=>dlg.showModal();
for(const id of ['closeRules','understood'])document.getElementById(id).onclick=()=>dlg.close();
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let locale='ru';
try{locale=normalizeLocale(localStorage.getItem(LOCALE_KEY));}catch{}
const t=source=>translate(locale,source);
const boardFocus=createBoardFocus(matchRoot,document,syncBoardFocusButton);
function syncBoardFocusButton(){
  const button=$('matchFullscreen');if(!button)return;
  const active=boardFocus.active(),label=t(active?'Выйти из полноэкранного режима':'На весь экран');
  button.setAttribute('aria-pressed',String(active));button.setAttribute('aria-label',label);button.title=label;
  $('matchFullscreenLabel').textContent=label;
}
function renderChrome(){
  document.documentElement.lang=locale;
  document.title=t('Сруб — настольная игра');
  for(const el of document.querySelectorAll('[data-i18n]')){
    if(!el.dataset.i18n)el.dataset.i18n=el.textContent;
    el.textContent=t(el.dataset.i18n);
  }
  for(const el of document.querySelectorAll('[data-i18n-aria]'))el.setAttribute('aria-label',t(el.dataset.i18nAria));
  renderRulesPowers(STARTER_IDS);
  for(const button of document.querySelectorAll('[data-language]'))button.setAttribute('aria-pressed',String(button.dataset.language===locale));
}
function renderRulesPowers(ids){
  $('rulesPowers').innerHTML=ids.map(id=>CREATURES[id]).filter(Boolean).map(c=>{const p=POWERS[c.powerId];return `<div><b>${esc(t(c.name))} · ${esc(t(p.name))}</b><p>${esc(t(p.description))}</p><small>${p.maxUses===null?t('Без ограничения'):p.maxUses+t(' за партию')}</small></div>`;}).join('');
}
function switchLocale(next){
  locale=normalizeLocale(next);
  try{localStorage.setItem(LOCALE_KEY,locale);}catch{}
  renderChrome();render();
}
for(const button of document.querySelectorAll('[data-language]'))button.addEventListener('click',()=>switchLocale(button.dataset.language));
renderChrome();
const invite=new URLSearchParams(location.search).get('code')?.toUpperCase()??'';
let name='', secondName='', codeInput=invite,capacity=2;
let session=null, room=null, state=null, revision=0, local=false, figure=null, selectedToken=null, pending=false, error='', timer=null, countdownTimer=null, serverOffset=0, connection='online', epoch=0, treeSeat=null, cardId=null;
const SESSION_KEY='srub-v6-session';
let realtimeConfig=null,realtimeConnected=false,wakePending=false,failedPolls=0,polling=false;
const realtime=createRoomRealtime({
  onStatus(connected){realtimeConnected=connected;matchRoot.dataset.syncMode=connected?'realtime':'fallback';schedule();},
  onReady(){wakePending=true;schedule();},
  onRevision(next){if(next>revision&&!wakePending){wakePending=true;schedule();}}
});
let restoreState=null,movePreview=null,tokenHint=null,inventoryKey=null,inventoryLayouts=[null,null];
let announcementState=null,devMenuOpen=false,resultAnimationKey=null;
const remoteMotion=createRemoteMotion(matchRoot);
const announcements=createAnnouncements(matchRoot,document,event=>{
  if(event.kind==='start')return t('Игра началась');
  if(event.kind==='placement')return placementAnnouncement(event,room?.players[event.seat]?.name??'',local||event.seat===session?.seat,t);
  if(event.kind==='skipped')return !local&&event.seat===session?.seat?t('Ваш ход пропущен'):(room?.players[event.seat]?.name??'')+t(' — пропуск хода');
  if(event.kind==='eliminated')return !local&&event.seat===session?.seat?t('Вы выбыли'):(room?.players[event.seat]?.name??'')+t(' — выбыл(а)');
  const name=room?.players[event.seat]?.name??'',mine=!local&&session?.seat===event.seat;
  if(event.kind==='turn')return turnAnnouncement(name,mine,t);
  return local?name+t(' — победа!'):t(mine?'Вы победили':'Вы проиграли');
});
function syncAnnouncements(){
  const snapshot=announcementSnapshot(room,epoch),events=announcementEvents(announcementState,snapshot);
  announcementState=snapshot;
  if(!snapshot||snapshot.phase!=='game')announcements.clear();
  else {if(!local)turnHaptic(events,session?.seat);announcements.show(events);}
}
function storeSession(){try{if(session)localStorage.setItem(SESSION_KEY,JSON.stringify(session));else localStorage.removeItem(SESSION_KEY);}catch{}}
function displayOrder(){return playerOrder(local?0:session?.seat,room?.capacity??2);}
function resetSelection(){figure=null;selectedToken=null;}
function resetInventory(){inventoryKey=null;inventoryLayouts=[null,null];tokenHint=null;}
function resetTreeView(){treeSeat=null;cardId=null;}
function charges(info){return info?.remaining===null?'∞':`${info?.remaining??0}/${info?.maxUses??0}`;}
function bind(id,event,fn){const el=$(id);if(el)el.addEventListener(event,fn);}
const description=id=>t(POWERS[CREATURES[id].powerId].description);
function renderLobby(){
  app.innerHTML=`<section class="lobby"><div class="intro"><h1>${t('Сруб')}</h1><div class="motif">✧</div><p class="intro-description">${t('Духи дома и леса спорят за покинутый хутор. Возводите избы, вселяйтесь в готовый дом и перекрывайте пути сопернику.')}</p><div class="lobby-map"><img src="${ART.preview}" alt="${t('Осенний берёзовый лес и покинутый хутор')}" draggable="false"></div></div>
  <section class="lobby-panel"><h2>${DEMO?t('Игра на одном устройстве'):t('Комната для игроков')}</h2><form id="entryForm">
  <label for="name">${DEMO?t('Первый игрок'):t('Ваш никнейм')}</label><input id="name" maxlength="24" ${DEMO?'':'required'} placeholder="${DEMO?t('Игрок 1'):t('Введите имя')}" value="${esc(name)}" autocomplete="nickname">
  ${DEMO?'':`<p class="subtle nickname-note">${t('Никнейм сохраняет ваше развитие. Пароль не нужен.')}</p>`}
  ${DEMO?`<label for="secondName">${t('Второй игрок')}</label><input id="secondName" maxlength="24" placeholder="${t('Игрок 2')}" value="${esc(secondName)}"><p class="subtle">${t('Локальная версия: оба игрока выбирают персонажей и ходят по очереди на одном устройстве.')}</p>`:`<label for="joinCode">${t('Код комнаты (необязательно)')}</label><input id="joinCode" maxlength="6" autocapitalize="characters" placeholder="ABC234" value="${esc(codeInput)}" autocomplete="off"><p class="subtle">${t('Оставьте код пустым, чтобы создать комнату.')}</p>`}
  ${!codeInput?`<label for="capacity">${t('Число игроков')}</label><select id="capacity">${[2,3,4].map(n=>`<option value="${n}" ${n===capacity?'selected':''}>${n}</option>`).join('')}</select>`:''}
  <button type="submit" id="enter" class="primary full" ${pending?'disabled':''}>${pending?t('Подключение…'):DEMO?t('Перейти в лобби'):codeInput?t('Войти по коду'):t('Создать комнату')}</button></form>
  ${DEMO?'':`<button class="secondary full local-link" id="local">${t('Пробная игра на одном устройстве')}</button>`}
  ${error?`<p class="error" role="alert">${esc(t(error))}</p>`:''}</section></section>`;
  bind('capacity','change',e=>capacity=Number(e.target.value));
  bind('name','input',e=>{name=e.target.value;});
  bind('secondName','input',e=>{secondName=e.target.value;});
  bind('joinCode','input',e=>{codeInput=e.target.value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g,'');e.target.value=codeInput;$('enter').textContent=codeInput?t('Войти по коду'):t('Создать комнату');});
  bind('entryForm','submit',async e=>{
    e.preventDefault();if(pending)return;
    if(DEMO){startLocal();return;}
    error='';if(!name.trim()){error='Введите имя.';render();return;}
    if(codeInput&&codeInput.length!==6){error='Введите код из 6 символов.';render();return;}
    pending=true;renderLobby();
    try{const result=await request({op:codeInput?'join':'create',name,code:codeInput,capacity});local=false;session={code:result.code,auth:result.auth,seat:result.seat};storeSession();accept(result,true);}
    catch(e){error=e.message;}finally{pending=false;render();schedule();}
  });
  bind('local','click',startLocal);
}
function startLocal(){
  local=true;room=createLobby(name.trim().slice(0,24)||t('Игрок 1'),Math.floor(Math.random()*capacity),{capacity});for(let i=1;i<capacity;i++)room=joinLobby(room,i===1&&secondName.trim()?secondName.trim().slice(0,24):t('Игрок ') +(i+1));
  state=null;revision=0;error='';resetInventory();resetTreeView();resetSelection();render();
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
  if(!p)return `<div class="room-seat empty"><div class="seat-avatar empty-avatar">?</div><div><b>${t('Свободное место')}</b><span>${t('Ждём игрока')}</span></div></div>`;
  return `<div class="room-seat ${p.ready?'ready':''}"><div class="seat-avatar ${p.god?CREATURES[p.god].color:''}">${p.god?`<img src="${ART.pawn[p.god]}" alt="">`:'⌂'}</div><div><b>${esc(p.name)}${!local&&i===session.seat?t(' (вы)'):''}</b><span>${p.god?t(CREATURES[p.god].name):t('Выбирает персонажа')}</span></div><span class="ready-label">${p.ready?t('Готов ✓'):t('Не готов')}</span></div>`;
}
function pickPanel(seat){
  const p=room.players[seat],locked=p.ready||room.phase==='countdown';
  return `<section class="selection-panel"><h3>${local?esc(p.name):t('Ваши персонажи')}</h3>${p.water?waterBalance(p.water,locale):''}<div class="god-picker arsenal">${availableCharacters(room,seat).map(id=>{
    const g=CREATURES[id],taken=(!room.progression||room.capacity===2)&&room.players.some((x,i)=>i!==seat&&x.god===id),chosen=p.god===id;
    return `<button type="button" class="god-choice ${chosen?'selected':''}" data-pick="${id}" data-seat="${seat}" aria-pressed="${chosen}" ${locked||taken||pending?'disabled':''}><div class="icon-art ${g.color}"><img src="${ART.pawn[id]}" alt=""></div><b>${t(g.name)}</b><small>${t(POWERS[g.powerId].name)}${taken?t(' · занят'):''}</small></button>`;
  }).join('')}</div><p class="power-preview">${p.god?esc(description(p.god)):t('Выберите одного из доступных персонажей.')}</p>
  <button class="quiet full arsenal-tree" data-tree="${seat}" ${room.phase==='countdown'?'disabled':''}>${t('Древо персонажей')}</button>
  <button class="${p.ready?'secondary':'primary'} full" data-ready="${seat}" ${pending||!p.god||room.players.length<(room.capacity??2)?'disabled':''}>${p.ready?t('Отменить готовность'):t('Готов')}</button></section>`;
}
function renderRoomLobby(){
  const countdown=room.phase==='countdown';
  app.innerHTML=`<section class="room-page">${roomToolbar()}${countdown?`<div class="countdown-box countdown-banner" role="status"><span>${t('Начало партии через')}</span><strong id="countdownNumber">${remainingSeconds()}</strong></div>`:''}<div class="room-layout"><div class="lobby-panel"><h2>${t('Выбор персонажей')}</h2><div class="selection-grid ${local?'local-picks':''}">${(local?displayOrder():[session.seat]).map(pickPanel).join('')}</div></div>
  <aside class="room-side"><div class="lobby-panel"><h3>${t('Участники')}</h3>${displayOrder().map(i=>playerStatus(room.players[i],i)).join('')}
  ${!local&&room.players.length<(room.capacity??2)?`<div class="room-invite"><p class="subtle">${t('Передайте код другим игрокам')}</p><strong>${esc(session.code)}</strong></div>`:''}
  ${countdown?'':`<p class="subtle room-hint">${t('Партия начнётся, когда все игроки будут готовы.')}</p>`}</div>${!local&&session.seat===0?'<details class="lobby-panel dev-menu" id="devMenu" '+(devMenuOpen?'open':'')+'><summary>'+t('Режим разработчика')+'</summary><label><input type="checkbox" id="devCharacters" '+(room.devAllCharacters!==false?'checked':'')+' '+(pending||countdown?'disabled':'')+'> '+t('Разрешить всех персонажей')+'</label><p class="subtle">'+t('Не меняет открытых персонажей профиля.')+'</p></details>':''}</aside></div>
  ${connectionText()?'<p class="status-line" role="status">'+esc(connectionText())+'</p>':''}${error?'<p role="alert" class="error">'+esc(t(error))+'</p>':''}</section>`;
  bindRoomToolbar();
  bind('devMenu','toggle',e=>{devMenuOpen=e.target.open;});
  bind('devCharacters','change',e=>submit('devCharacters',{value:e.target.checked},0));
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
function matchStatusLine(displayState){
  const status=matchStatus(displayState,t);
  return `<div class="match-status-line" role="status" aria-live="polite"><span class="match-status-stage">${esc(status.stage)}</span>${status.name?`<div class="match-status-action"><strong title="${esc(status.name)}">${esc(status.name)}</strong><span aria-hidden="true">·</span><span>${esc(status.action)}</span></div>`:''}</div>`;
}
function winnerOverlay(animate){
  const result=resultPresentation(room,session?.seat,local,t),player=result.player;
  const affinity=progressionNode(player.god)?.affinity;
  const reward=room.progression&&room.result.winner===session?.seat&&affinity;
  return `<div class="winner-overlay ${animate?'celebrate':''}" role="dialog" aria-modal="true" aria-labelledby="winnerTitle">
    <div class="winner-leaves" aria-hidden="true">${Array.from({length:8},(_,i)=>`<i class="victory-leaf" style="--leaf:${i}"></i>`).join('')}</div>
    <div class="winner-panel">
      <div class="winner-medallion"><img src="${ART.avatar[player.god]??ART.portrait[player.god]}" alt=""></div>
      <h2 id="winnerTitle" tabindex="-1">${esc(result.title)}</h2>
      ${reward?`<div class="winner-reward"><i class="water-drop ${affinity}" aria-hidden="true"></i><span>+1 ${esc(t(WATER_LABELS[affinity]))}</span></div>`:''}
      <div class="winner-actions"><button id="rematch" class="primary" ${pending?'disabled':''} ${local?'':`aria-pressed="${result.voted}"`}>${esc(result.button)}</button><button id="exit" class="secondary" ${pending?'disabled':''}>${t('Выйти')}</button></div>
      ${local?'':`<p class="winner-votes" role="status">${t('Реванш')}: ${result.votes}/${result.total}</p>`}
      ${connectionText()?`<p class="winner-message">${esc(connectionText())}</p>`:''}
      ${error?`<p class="winner-message error" role="alert">${esc(t(error))}</p>`:''}
    </div>
  </div>`;
}
async function requestRematch(){
  if(pending||room?.phase!=='results')return;
  if(!local){await submit('rematch',{value:!room.players[session.seat].rematch});return;}
  // One device represents all seats; a single rematch button is sufficient.
  for(let seat=0;room?.phase==='results'&&seat<room.players.length;seat++){
    if(!room.players[seat].rematch&&!await submit('rematch',{value:true},seat))break;
  }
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
  ${p.water?waterBalance(p.water,locale):''}
  ${renderCharacterTree(p.unlocked,locale,p.water)}
  ${error?'<p class="error" role="alert">'+esc(t(error))+'</p>':''}</div></section>`;
  const viewport=app.querySelector('.tree-viewport');if(viewport)viewport.scrollLeft=(viewport.scrollWidth-viewport.clientWidth)/2;
  bindRoomToolbar();
  bind('backTree','click',()=>{const seat=treeSeat;resetTreeView();render();app.querySelector('[data-tree="'+seat+'"]')?.focus();});
  for(const b of app.querySelectorAll('[data-card]'))b.onclick=()=>{
    const id=b.dataset.card;
    if(!graphHasCharacter(id))return;
    cardId=id;render();focusView('characterTitle');
  };
}
function renderUnlock(id){
  const p=room.players[treeSeat],status=unlockStatus(p,id),n=status.node;
  if(!n){cardId=null;renderTree();return;}
  const label=t(WATER_LABELS[n.affinity]),name=t(CREATURES[id].name);
  app.innerHTML=`<section class="room-page character-page">${roomToolbar()}<div class="character-container">
    <button class="quiet character-back" id="backCard">${t('← К древу')}</button>
    <article class="character-card locked-character" aria-labelledby="characterTitle">
      <header class="character-heading"><div><h2 id="characterTitle" tabindex="-1">${esc(name)}</h2><p>${t('Закрыт')}</p></div></header>
      <img class="locked-portrait" src="${ART.avatar[id]}" alt="">
      ${waterBalance(p.water,locale)}<div class="unlock-cost"><i class="water-drop ${n.affinity}"></i> <b>${n.cost} · ${esc(label)}</b></div>
      ${status.missing?.length?`<p>${t('Требуются')}: ${status.missing.map(r=>esc(t(CREATURES[r].name))).join(', ')}</p>`:''}
      <button id="unlockCharacter" class="primary" ${pending||!status.available?'disabled':''}>${t(status.reason==='water'?'Недостаточно воды.':status.reason==='prerequisite'?'Сначала откройте предыдущих персонажей.':'Открыть персонажа')}</button>
      ${error?`<p class="error" role="alert">${esc(t(error))}</p>`:''}
    </article></div></section>`;
  bindRoomToolbar();bind('backCard','click',()=>{cardId=null;render();app.querySelector('[data-card="'+id+'"]')?.focus();});
  bind('unlockCharacter','click',()=>submit('unlock',{character:id},treeSeat));
}
function renderCharacterCard(){
  if(!room.players[treeSeat]?.unlocked.includes(cardId)){renderUnlock(cardId);return;}
  const card=characterCard(cardId,locale);
  if(!card||!graphHasCharacter(cardId)){cardId=null;renderTree();return;}
  app.innerHTML=`<section class="room-page character-page">${roomToolbar()}
  <div class="character-container"><button class="quiet character-back" id="backCard">${t('← К древу')}</button>
  <article class="character-card ${esc(card.color)}" aria-labelledby="characterTitle">
    <header class="character-heading"><div><h2 id="characterTitle" tabindex="-1">${esc(card.name)}</h2><p>${esc(card.subtitle)}</p></div><span class="character-sigil" aria-hidden="true">${esc(card.symbol)}</span></header>
    <div class="character-content"><img class="character-portrait" src="${esc(card.portrait)}" width="752" height="1009" alt="${esc(card.portraitAlt)}" draggable="false">
      <div class="character-details">
        <section class="character-ability"><div class="character-ability-heading"><h3><span aria-hidden="true">${card.powerArtwork?`<img class="card-power-art" src="${esc(card.powerArtwork)}" alt="">` :esc(card.powerIcon)}</span> ${esc(card.powerName)}</h3><span class="character-uses">${esc(card.powerUses)}</span></div><p>${esc(card.powerDescription)}</p></section>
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
  const ownProgress=r=>r?.players?.[session?.seat]?.profileId?JSON.stringify([r.players[session.seat].water,r.players[session.seat].unlocked]):'';
  const changed=!room||result.revision!==revision||phaseChanged||ownProgress(result.room)!==ownProgress(room);
  if(changed)resetSelection();
  room=result.room;state=result.state;revision=result.revision;connection='online';serverOffset=result.serverTime-Date.now();realtimeConfig=result.realtime??null;failedPolls=0;
  if(phaseChanged||!['lobby','results'].includes(room.phase))resetTreeView();
  if(changed)error='';
  return changed;
}
function schedule(){
  clearTimeout(timer);
  if(!session||local||!room||room.phase==='closed'||document.hidden){realtime.stop();return;}
  if(pending||polling)return;
  realtime.connect(realtimeConfig);
  const delay=roomSyncDelay({connected:realtimeConnected,phase:room.phase,countdownRemaining:room.countdownEndsAt-(Date.now()+serverOffset),failures:failedPolls,wake:wakePending});
  timer=setTimeout(poll,delay);
}
async function poll(){
  if(!session||local||pending||document.hidden||polling||room?.phase==='closed'){schedule();return;}
  clearTimeout(timer);const marker=epoch;polling=true;wakePending=false;
  try{
    const result=await request({op:'state',code:session.code,auth:session.auth});
    if(marker!==epoch||!session||local||pending){if(marker===epoch)wakePending=true;return;}
    const wasOffline=connection!=='online';
    const motion=result.revision>revision&&room?.phase==='game'&&result.room.phase==='game'?remoteMotion.capture(state,result.state,session.seat):[];
    if(accept(result)||wasOffline){render();remoteMotion.play(motion);}
  }catch(e){
    if(marker!==epoch||pending)return;
    if(e.status===404||e.status===403){leave();error=e.message;render();return;}
    failedPolls++;
    if(connection!=='offline'){connection='offline';render();}
  }finally{polling=false;schedule();}
}
async function submit(op,data={},actingSeat=null){
  if(pending)return false;
  // Commit the drop visually before removing its drag ghost. The server still
  // owns the real state, revision, turn and victory; inputs stay locked meanwhile.
  const seat=actingSeat??(local?state?.turn:session?.seat);
  movePreview=op==='move'?createMovePreview(state,seat,data.figure,data.move,revision,data.steps):op==='build'?createBuildPreview(state,seat,data.target,data.powerId??null,revision):op==='power'?createPowerPreview(state,seat,data.figure,data.target,data.powerId,revision):null;
  tokenHint=op==='power'&&data.powerId&&selectedToken?.powerId===data.powerId?{...selectedToken}:null;
  selectedToken=null;pending=true;error='';clearTimeout(timer);render();
  if(local){
    try{
      const previousPhase=room.phase;
      room=roomAction(room,actingSeat??state?.turn??0,op,data);
      state=room.game;revision++;resetSelection();if(room.phase!==previousPhase||!['lobby','results'].includes(room.phase))resetTreeView();return true;
    }catch(e){error=e.message;return false;}finally{pending=false;movePreview=null;render();tokenHint=null;}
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
          if(attempt<2&&['select','ready','rematch','leave','unlock','devCharacters'].includes(op))continue;
        }else if(!e.status||e.status>=500){
          try{const fresh=await request({op:'state',code:session.code,auth:session.auth});if(marker===epoch)accept(fresh);}catch{connection='offline';}
        }
        throw e;
      }
    }
  }catch(e){if(marker===epoch)error=e.message;return false;}
  finally{if(marker===epoch){pending=false;movePreview=null;render();tokenHint=null;schedule();}}
}
function leave(){
  restoreState=null;movePreview=null;epoch++;resetInventory();clearTimeout(timer);clearInterval(countdownTimer);session=null;room=null;state=null;local=false;pending=false;revision=0;realtimeConfig=null;wakePending=false;failedPolls=0;realtime.stop();resetTreeView();serverOffset=0;resetSelection();storeSession();error='';connection='online';codeInput='';
  if(location.search)history.replaceState(null,'',location.pathname);
}
async function exitRoom(){
  if(pending)return;
  if(!confirm(local?t('Выйти из пробной игры?'):t('Выйти и закрыть комнату для всех игроков?')))return;
  if(local||room.phase==='closed'||await submit('leave')){leave();render();}
}
async function copy(value,id){
  try{await navigator.clipboard.writeText(value);const el=$(id);if(el)el.textContent=t('Скопировано ✓');}catch{window.prompt(t('Скопируйте:'),value);}
}
// Drag and click consume the same server-authoritative action options.
let drag=null,suppressClickUntil=0;
document.addEventListener('pointerdown',()=>{suppressClickUntil=0;},true);
function canInteract(){
  return Boolean(state&&['placing','playing'].includes(state.status)&&!pending&&(local||session?.seat===state.turn));
}
function currentOptions(actingFigure=figure){
  return turnActions(state,canInteract(),actingFigure);
}
function powerArt(powerId){
  const art=ART.powerToken[powerId];
  return art?`<img src="${esc(art)}" alt="" draggable="false">`:esc(POWERS[powerId]?.icon??'✦');
}
function clearDrag(){
  if(!drag)return;
  drag.ghost?.remove();drag.source?.classList.remove('dragging-source');
  app.querySelector('.board')?.classList.remove('power-dragging');
  for(const el of app.querySelectorAll('.drag-legal,.drag-over,.drag-winning,.drag-power-legal'))el.classList.remove('drag-legal','drag-over','drag-winning','drag-power-legal');
  for(const el of app.querySelectorAll('.drag-power-marker'))el.remove();
  drag=null;
}
function startDrag(e,source,details,targets){
  if(pending||e.button!==0||!e.isPrimary||!targets.size)return;
  clearDrag();
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,source,targets,active:false,revision,...details};
}
function beginDrag(e,owner,source){
  if(!canInteract()||state.phase!=='move'||!owner)return;
  const model=targetingModel(currentOptions(owner.actionFigure));
  startDrag(e,source,{kind:'pawn',owner},model.targets);
}
function beginTokenDrag(e,token,source){
  if(!canInteract()||state.turn!==token.seat||!inventoryLayouts[token.seat]?.occupied[token.slot])return;
  const model=targetingModel(currentOptions(),token.powerId);
  startDrag(e,source,{kind:'power',token},model.targets);
}
function tileAtPoint(e){return document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-cell]');}
function dragTarget(e){const el=tileAtPoint(e);return el&&drag?.targets.has(el.dataset.cell)?el:null;}
document.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  if(!drag.active&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7)return;
  if(!drag.active){
    drag.active=true;hoverCard.hide();drag.source.classList.add('dragging-source');
    const ghost=document.createElement('div');
    if(drag.kind==='power'){
      ghost.className='drag-ghost power-ghost';ghost.innerHTML=powerArt(drag.token.powerId);
      app.querySelector('.board')?.classList.add('power-dragging');
    }else{
      ghost.className='drag-ghost';ghost.innerHTML=`<img src="${pawnArtwork(state,drag.owner.seat)}" alt="" draggable="false">`;
    }
    matchRoot.append(ghost);drag.ghost=ghost;
    for(const el of app.querySelectorAll('[data-cell]'))if(drag.targets.has(el.dataset.cell)){
      if(drag.kind==='power'){
        el.classList.add('drag-power-legal');
        const marker=document.createElement('span');marker.className='action-marker drag-power-marker token-target-marker';marker.innerHTML=powerArt(drag.token.powerId);
        el.querySelector('.tile-body').append(marker);
      }else{
        el.classList.add('drag-legal');
        if(drag.targets.get(el.dataset.cell)?.some(action=>action.winning))el.classList.add('drag-winning');
      }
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
  if(d.revision!==revision||!canInteract()){clearDrag();return;}
  if(d.kind==='power'){
    if(target){selectedToken=d.token;selectTarget(d.targets,target);}
    else{clearDrag();selectedToken=null;error='';renderGame();}
  }else if(target){figure=d.owner.actionFigure;selectTarget(d.targets,target);}
  else{clearDrag();figure=d.owner.actionFigure;error=hovered&&hovered!==d.source.dataset.cell?moveBlockReason(state,state.turn,figure,hovered)??'':'';renderGame();}
});
document.addEventListener('pointercancel',clearDrag);
window.addEventListener('blur',clearDrag);
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&document.querySelector('dialog[open]'))return;
  if(e.key==='Escape'&&(selectedToken||drag)){
    const wasSelected=selectedToken;clearDrag();selectedToken=null;error='';renderGame();
    if(wasSelected)app.querySelector(`[data-token-seat="${wasSelected.seat}"][data-token-slot="${wasSelected.slot}"]`)?.focus({preventScroll:true});
  }else if(e.key==='Escape'&&boardFocus.isFallback()&&!document.querySelector('dialog[open]')){
    e.preventDefault();void boardFocus.exit();
  }
});

// Display the real, illustrated pieces as a reserve, rather than abstract
// ability buttons. The count is always authoritative, including on reload;
// only the choice of which identical well remains occupied is local.
function reconcileInventories(displayState){
  const key=`${epoch}:${room.matchNumber}:${state.players.map(p=>p.god).join(',')}`;
  if(inventoryKey!==key){inventoryKey=key;inventoryLayouts=[null,null];}
  return state.players.map((_,seat)=>{
    const prefer=tokenHint?.seat===seat?tokenHint.slot:null;
    inventoryLayouts[seat]=powerTray(powerInfo(state,seat),inventoryLayouts[seat],prefer);
    return powerTray(powerInfo(displayState,seat),inventoryLayouts[seat],prefer);
  });
}
function statusIcon(effect){
  const art=ART.status?.[effect.kind]??ART.effect[effect.kind];
  return art?`<img src="${esc(art)}" alt="" draggable="false">`:esc(effect.icon??'✦');
}
function statusBadges(effects){
  return effects.map(e=>`<span class="pawn-effect" aria-hidden="true">${statusIcon(e)}</span>`).join('');
}
function seatBadge(s,seat){
  if(seat===neutralSeat(s)||!s.players[seat]||s.players.filter(p=>p.god===s.players[seat].god).length<2)return '';
  return `<span class="seat-marker seat-${seat}" aria-hidden="true"></span>`;
}
function pawnArtwork(s,seat){return ART.pawn[seat===neutralSeat(s)?'neutral':s.players[seat]?.god];}
function controlledAt(s,id){return controlledPawns(s,s.turn).find(p=>p.id===id);}
function tabletPawns(displayState,i){
  const entries=Array.from({length:pawnCount(displayState,i)},(_,f)=>({seat:i,figure:f,actionFigure:f}));
  if(neutralSeat(displayState)!=null)entries.push({seat:neutralSeat(displayState),figure:0,actionFigure:2});
  for(const p of controlledPawns(displayState,i))if(!entries.some(e=>e.seat===p.seat&&e.figure===p.figure))entries.push(p);
  return `<div class="tablet-pawns" role="group" aria-label="${esc(t('Духи'))}">${entries.map(({seat,figure:f,actionFigure})=>{
    const statuses=pawnEffectsAt(displayState,seat,f),unavailable=pawnUnavailable(displayState,seat,f)&&!controlledPawns(displayState,i).some(p=>p.seat===seat&&p.figure===f),placed=Boolean(displayState.positions[seat]?.[f]);
    const label=seat===neutralSeat(displayState)?t('Угольный дух'):t('Дух ')+(f+1)+(unavailable?' · '+t('Недоступен'):placed?'':' · '+t('Не размещён'));
    return `<button type="button" class="tablet-pawn ${unavailable?'unavailable':''} ${!placed?'unplaced':''}" data-tablet-pawn="${actionFigure}" data-hover-card="pawn" data-hover-seat="${seat}" data-hover-figure="${f}" aria-label="${esc(label)}"><img src="${pawnArtwork(displayState,seat)}" alt="" draggable="false">${seatBadge(displayState,seat)}<span class="pawn-effects">${statusBadges(statuses)}</span></button>`;
  }).join('')}</div>`;
}
function matchPlayer(p,i,inventory,options,position,displayState=state){
  const g=CREATURES[p.god],info=powerInfo(state,i),active=['placing','playing'].includes(state.status)&&state.turn===i;
  const you=!local&&i===session.seat;
  const ready=active&&playablePowerTargets(options,info.power.id).length>0;
  const mimicTypes=info.power.id==='mimic'&&ready?[...new Set(options.filter(a=>a.sourcePower).map(a=>a.sourcePower))]:[];
  const mimicChoices=mimicTypes.map(id=>`<button type="button" class="mimic-source ${selectedToken?.sourcePower===id?'token-selected':''}" data-mimic-power="${esc(id)}" data-hover-card="mimic-source" data-hover-seat="${i}" aria-label="${esc(t('Заимствовать: ')+t(POWERS[id].name))}">${powerArt(id)}</button>`).join('');
  const powerLabel=t(info.power.name)+' · '+(inventory.count===null?'∞':inventory.count+'/'+info.maxUses);
  const passive=Boolean(info.power.maxMoves||info.power.maxBuilds);
  const tokenList=passive?`<button type="button" class="passive-power" data-hover-card="power" data-hover-seat="${i}" data-power-info="${i}" aria-label="${esc(t(info.power.name))}">${powerArt(info.power.id)}</button>`:inventory.occupied.map((occupied,slot)=>{
    const chosen=selectedToken?.seat===i&&selectedToken.slot===slot;
    const label=powerLabel+' · '+t(occupied?(ready?'Можно применить':'Справка о способности'):'Использовано');
    return occupied?`<button type="button" class="power-slot filled ${ready?'playable':''} ${chosen?'token-selected':''}" data-token-seat="${i}" data-token-slot="${slot}" data-power-id="${info.power.id}" data-hover-card="power" data-hover-seat="${i}" aria-label="${esc(label)}" aria-pressed="${chosen}"><span class="power-piece">${powerArt(info.power.id)}</span>${inventory.stacked?`<span class="token-count">${inventory.count===null?'∞':inventory.count}</span>`:''}</button>`:`<span class="power-slot empty" data-hover-card="power" data-hover-seat="${i}" aria-label="${esc(label)}">${inventory.stacked?`<span class="token-count">0</span>`:''}</span>`;
  }).join('');
  return `<div class="match-player tray-${position} ${g.color} ${active?'active':''} ${state.eliminated?.includes(i)?'eliminated':''}" data-match-seat="${i}">
    <button type="button" class="match-avatar" data-power-info="${i}" data-hover-card="faction" data-hover-seat="${i}" aria-label="${esc(t(g.name)+': '+t(info.power.name))}"><img src="${ART.avatar[p.god]??ART.portrait[p.god]}" alt="" draggable="false">${seatBadge(state,i)}</button>
    <div class="match-identity"><b title="${esc(p.name)}"><span class="match-turn-dot" aria-label="${t(active?'Сейчас ходит':'Ожидает')}"></span><span class="match-name">${esc(p.name)}${you?' <span class="muted">'+t('(вы)')+'</span>':''}</span></b><small>${t(g.name)}</small></div>
    ${tabletPawns(displayState,i)}
    ${playerEffectsAt(displayState,i).length?`<div class="tablet-statuses" aria-label="${esc(t('Эффекты'))}">${playerEffectsAt(displayState,i).map((e,index)=>`<button type="button" class="tablet-status" data-hover-card="player-status" data-hover-seat="${i}" data-hover-effect="${index}" aria-label="${esc(t(e.label))}">${statusIcon(e)}</button>`).join('')}</div>`:''}
    <div class="token-reserve" role="group" aria-label="${esc(powerLabel)}">${tokenList}${mimicChoices}</div>
    ${position==='bottom'?`<button type="button" id="matchSettings" class="match-settings-toggle ${!local&&connection==='offline'?'offline':''}" aria-label="${esc(t('Управление игрой'))}" title="${esc(t('Управление игрой'))}" aria-haspopup="dialog"><img alt="" draggable="false" src="/assets/match-settings.webp"></button>`:''}
  </div>`;
}
function matchOpponents(seats){
  return `<div class="opponent-row">${seats.map(i=>{
    const p=state.players[i],g=CREATURES[p.god],active=['placing','playing'].includes(state.status)&&state.turn===i;
    return `<button class="opponent-tablet material-${opponentTabletMaterial(g.color)} ${active?'active':''} ${state.eliminated?.includes(i)?'eliminated':''}" data-hover-card="faction" data-hover-seat="${i}" aria-label="${esc(p.name+' · '+t(g.name)+(active?' · '+t('Сейчас ходит'):''))}"><span class="match-avatar"><img src="${ART.avatar[p.god]??ART.portrait[p.god]}" alt="">${seatBadge(state,i)}</span><span class="match-identity"><b>${esc(p.name)}</b><small>${esc(t(g.name))}</small></span></button>`;
  }).join('')}</div>`;
}
function matchHoverContent(el){
  if(el.dataset.hoverCard==='tree-character'){
    const id=el.dataset.card,p=room?.players[treeSeat],name=CREATURES[id]?.name;
    if(!p||!name)return '';
    if(!p.unlocked.includes(id))return `<strong>${esc(t(name))}</strong>`;
    const card=characterCard(id,locale);if(!card)return '';
    return `<div class="hover-faction"><img src="${esc(card.portrait)}" alt=""><div><strong>${esc(card.name)}</strong><small>${esc(card.subtitle)}</small><b>${esc(card.powerName)} · ${esc(card.powerUses)}</b><p>${esc(card.powerDescription)}</p></div></div><p class="hover-lore">${esc(card.lore)}</p>`;
  }
  const seat=Number(el.dataset.hoverSeat),p=state?.players[seat];if(!state||(!p&&seat!==neutralSeat(state)))return '';
  if(el.dataset.hoverCard==='faction'){
    const card=characterCard(p.god,locale);if(!card)return '';
    return `<div class="hover-faction"><img src="${esc(card.portrait)}" alt=""><div><strong>${esc(card.name)}</strong><small>${esc(card.subtitle)}</small><b>${esc(card.powerName)} · ${esc(card.powerUses)}</b><p>${esc(card.powerDescription)}</p></div></div><p class="hover-lore">${esc(card.lore)}</p>`;
  }
  if(el.dataset.hoverCard==='pawn'){
    const figure=Number(el.dataset.hoverFigure),effects=pawnEffectsAt(state,seat,figure);
    return `<div class="hover-heading"><span class="hover-art"><img src="${pawnArtwork(state,seat)}" alt=""></span><div><strong>${esc(seat===neutralSeat(state)?t('Угольный дух'):t('Дух ')+(figure+1))}</strong><small>${esc(p?t(CREATURES[p.god].name):t('Общий дух'))}</small></div></div>${effects.length?effects.map(e=>`<p><b>${esc(t(e.label))}</b> — ${esc(t(e.description??e.label))}${e.controller!=null?' · '+esc(t('Управляет: ')+state.players[e.controller].name):''}</p>`).join(''):`<p>${esc(t('Нет действующих эффектов'))}</p>`}`;
  }
  if(el.dataset.hoverCard==='player-status'){
    const e=playerEffectsAt(state,seat)[Number(el.dataset.hoverEffect)];if(!e)return '';
    return `<div class="hover-heading"><span class="hover-art">${statusIcon(e)}</span><strong>${esc(t(e.label))}</strong></div><p>${esc(t(e.description??e.label))}</p>`;
  }
  if(el.dataset.hoverCard==='mimic-source'){const power=POWERS[el.dataset.mimicPower];return power?`<div class="hover-heading"><span class="hover-art">${powerArt(power.id)}</span><strong>${esc(t(power.name))}</strong></div><p>${esc(t(power.description))}</p>`:'';}
  if(el.dataset.hoverCard==='power'){
    const info=powerInfo(state,seat);
    return `<div class="hover-heading"><span class="hover-art">${powerArt(info.power.id)}</span><div><strong>${esc(t(info.power.name))}</strong><small>${esc(charges(info))}${el.classList.contains('empty')?' · '+esc(t('Использовано')):''}</small></div></div><p>${esc(t(info.power.description))}</p>`;
  }
  return '';
}
function openPowerInfo(seat){
  const p=state?.players[seat];if(!p)return;
  const info=powerInfo(state,seat),dialog=$('abilityDialog');
  dialog.innerHTML=`<div class="dialog-top"><h2>${esc(t(info.power.name))}</h2><button class="quiet" id="closeAbility" aria-label="${t('Закрыть')}">✕</button></div><div class="ability-dialog-name"><span class="ability-token-art">${powerArt(info.power.id)}</span><div><b>${esc(t(CREATURES[p.god].name))}</b><small>${esc(charges(info))}</small></div></div><p>${esc(t(info.power.description))}</p>`;
  bind('closeAbility','click',()=>dialog.close());dialog.showModal();
}
function optionName(action,c){
  if(action.op==='power')return t(POWERS[action.powerId].actionLabel);
  if(action.op==='build')return t(constructionLabel(c));
  if(action.winning)return t('Вселиться — победа');
  return t(action.op==='place'?'Поставить духа':action.data.steps?.length>1?'Можно перейти за два шага':'Можно перейти');
}
function towerHTML(c){
  if(!c.height)return '';
  return `<img class="tower" src="${ART.building[c.roof?'roof':c.height]}" alt="" aria-hidden="true" draggable="false">`;
}
function tileHTML(id,c,ours,model,lastMarkers,displayState,actionableTiles){
  const owner=occupiedBy(displayState,id),g=owner?(owner.seat===neutralSeat(displayState)?{color:'charcoal',name:'Угольный дух'}:CREATURES[state.players[owner.seat].god]):null;
  const options=model.targets.get(id)??[];
  const canPlace=options.some(a=>a.op==='place'),canMove=options.some(a=>a.op==='move'),canBuild=options.some(a=>a.op==='build'||a.op==='power');
  const controlled=controlledAt(state,id),selectable=ours&&state.phase==='move'&&Boolean(controlled);
  const actionable=actionableTiles.has(id),immobile=selectable&&!actionable;
  const effectList=effectsAt(displayState,id),effect=effectList[0];
  const win=options.some(a=>a.winning),powerOnly=canBuild&&options.every(a=>a.powerId);
  const selected=selectable&&controlled.actionFigure===figure;
  const markers=lastMarkers.get(id)??[],built=markers.some(m=>m.kind==='build'||m.kind==='fire');
  const justMoved=ours&&displayState.pendingMove?.move===id;
  const classes=['tile',c.roof?'roofed':'',selectable?'selectable':'',actionable?'actionable-pawn':'',immobile?'immobile':'',canPlace?'placeable':'',canMove?'legal':'',canBuild?'buildable':'',win?'winning':'',selected?'selected':'',justMoved?'moving-figure':'',built?'last-build':'',effect?'effect-'+effect.kind:'',powerOnly?'power-target':''].filter(Boolean).join(' ');
  const label=[t(buildingLabel(c)),g?t(g.name):'',owner&&owner.seat!==neutralSeat(displayState)?state.players[owner.seat]?.name:'',selectable?(immobile?t('Дух не может перейти'):t('Выбрать духа')):'',...options.map(a=>optionName(a,c)),...effectList.map(e=>t(e.label)),built?t('Последнее действие строительства'):''].filter(Boolean).join(', ');
  const markerFor=a=>a.op==='move'?(a.winning?'★':a.data.steps?.length>1?'••':'•'):a.op==='place'?'◦':a.powerId?powerArt(a.sourcePower??a.powerId):`<img class="build-target-icon" src="${constructionArt(a.kind)}" alt="" draggable="false">`;
  const marker=options.length?`<span aria-hidden="true" class="action-marker ${canMove?'move-marker-v3':''} ${powerOnly?'token-target-marker':canBuild?'build-target-marker':''}">${options.map(markerFor).join('')}</span>`:'';
  return `<button class="${classes}" data-cell="${id}" data-height="${c.height}" style="left:${50+(c.q+c.r/2)*18}%;top:${50+c.r*16.84}%;--height:${c.height}" aria-label="${esc(label)}" ${!options.length&&!selectable?'aria-disabled="true"':''}><span class="tile-surface"></span>${towerHTML(c)}${effectList.some(e=>e.kind==='water')?`<img class="water-pool" src="${ART.effect.water}" alt="" aria-hidden="true" draggable="false">`:''}${effectList.some(e=>e.kind==='windfall')?`<img class="windfall-branches" src="${ART.effect.windfall}" alt="" aria-hidden="true" draggable="false">`:''}<span class="tile-body">${g?`<span class="pawn ${g.color} ${pawnUnavailable(displayState,owner.seat,owner.figure)&&!(ours&&controlled)?'unavailable':''}"><img src="${pawnArtwork(state,owner.seat)}" alt="" draggable="false">${seatBadge(state,owner.seat)}<span class="pawn-effects">${statusBadges(pawnEffectsAt(displayState,owner.seat,owner.figure))}</span></span>`:''}${marker}${effectList.some(e=>e.kind==='ward')?`<img class="effect-emblem ward" src="${ART.effect.ward}" alt="" title="${esc(t(effect.label))}" draggable="false">`:''}${effectList.filter(e=>['boletus','amanita'].includes(e.kind)).map(e=>`<img class="effect-emblem mushroom" src="${ART.effect[e.kind]}" alt="${esc(t(e.label))}" draggable="false">`).join('')}${markers.length?`<span class="last-markers" aria-hidden="true">${markers.map(m=>`<img class="last-mark last-mark-${m.kind}" src="${ART.lastAction[m.kind]}" alt="" draggable="false">`).join('')}</span>`:''}</span></button>`;
}
function selectTarget(targets,id){
  const intent=targetIntent(targets,id);
  if(intent.kind==='commit')submit(intent.action.op,intent.action.data);
}
function pawnTurnControls(authoritative,displayState,viewerSeat,canAct,historyLength){
  const model=pawnTurnControlModel(authoritative,displayState,viewerSeat,canAct,historyLength);
  if(!model)return '';
  const control=(id,label,art,enabled)=>`<button type="button" class="turn-control" id="${id}" aria-label="${esc(t(label))}" title="${esc(t(label))}" ${enabled?'':'disabled'}><img src="/assets/${art}.webp" alt="" draggable="false"></button>`;
  return `<div class="pawn-turn-controls" role="group" aria-label="${esc(t('Управление ходом'))}" data-height="${model.height}" data-anchor="${esc(model.id)}" style="left:${model.x}%;top:${model.y}%">
    <div class="pawn-control-back">${control('undoTurn','Отменить действие','undo',model.undoEnabled)}</div>
    <div class="pawn-control-next">${model.finishMove?control('finishMove','Перейти к строительству','last-build',model.finishEnabled):control('commitTurn','Завершить ход','commit',model.commitEnabled)}</div>
  </div>`;
}
function renderGame(){
  remoteMotion.clear();hoverCard.reset();clearDrag();
  const canAct=canInteract(),allBuildActions=canAct?legalBuilds(state):[];
  if(canAct&&state.phase==='move'&&state.pendingMove)figure=state.pendingMove.figure;
  if(canAct&&state.borrowedPower)figure=state.borrowedPower.figure;
  const options=turnActions(state,canAct,figure,allBuildActions);
  if(selectedToken&&(!canAct||selectedToken.seat!==state.turn||!playablePowerTargets(options,selectedToken.powerId).length))selectedToken=null;
  const actionableTiles=actionablePawnTiles(state,canAct,allBuildActions);
  if(canAct&&state.borrowedPower?.pending)selectedToken={seat:state.turn,slot:0,powerId:state.borrowedPower.powerId};
  const model=targetingModel(selectedToken?.sourcePower?options.filter(a=>a.sourcePower===selectedToken.sourcePower):options,selectedToken?.powerId);
  const displayState=moveDisplayState(state,revision,movePreview);
  const inventories=reconcileInventories(displayState);
  const displayLast=displayState.pendingMove??displayState.last;
  const lastMarkers=routeMarkers(displayLast),edges=routeEdges(displayLast);
  const {ownSeat:bottomSeat,opponents}=matchPerspective(state,session?.seat,local);
  const ended=room.phase==='results',resultKey=epoch+':'+room.matchNumber;
  const celebrate=ended&&resultAnimationKey!==resultKey;
  if(ended)resultAnimationKey=resultKey;
  const oldFocus=ended?document.activeElement?.id:null;
  app.innerHTML=`<section class="game board-first-game">
  <div class="match-table board-wrap ${pending?'busy':''}"><div class="board-stage">${matchOpponents(opponents)}${matchStatusLine(displayState)}
    <div class="board" aria-label="${t('Игровое поле')}">${Object.entries(displayState.board).map(([id,c])=>tileHTML(id,c,canAct,model,lastMarkers,displayState,actionableTiles)).join('')}<div class="route-edges" aria-hidden="true">${edges.map(edge=>`<span class="route-edge" data-from="${esc(edge.from)}" data-to="${esc(edge.to)}" style="left:${edge.x}%;top:${edge.y}%;--edge-angle:${edge.angle}deg"></span>`).join('')}</div>${pawnTurnControls(state,displayState,bottomSeat,canAct,room.history?.length??0)}</div>
    ${matchPlayer(state.players[bottomSeat],bottomSeat,inventories[bottomSeat],options,'bottom',displayState)}${!ended&&error?`<div class="board-error" role="alert">${esc(t(error))}</div>`:''}${ended?winnerOverlay(celebrate):''}</div></div></section>`;
  if(ended){
    for(const el of app.querySelectorAll('.board,.opponent-row,.match-player'))el.inert=true;
    bind('rematch','click',requestRematch);bind('exit','click',exitRoom);
    if(celebrate)focusView('winnerTitle');
    else if(oldFocus==='rematch'||oldFocus==='exit')focusView(oldFocus);
    return;
  }
  for(const tile of app.querySelectorAll('[data-cell]')){
    const id=tile.dataset.cell,owner=controlledAt(state,id);
    tile.onclick=()=>{
      if(!canAct||pending||performance.now()<suppressClickUntil)return;
      if(selectedToken&&model.targets.has(id))selectTarget(model.targets,id);
      else if(state.phase==='move'&&owner){figure=owner.actionFigure;error='';renderGame();}
      else if(model.targets.has(id))selectTarget(model.targets,id);
      else if(selectedToken){selectedToken=null;error='';renderGame();}
      else if(state.phase==='move'&&figure!==null){error=moveBlockReason(state,state.turn,figure,id)??'';renderGame();}
    };
    if(tile.classList.contains('selectable'))tile.onpointerdown=e=>beginDrag(e,owner,tile);
  }
  for(const button of app.querySelectorAll('[data-mimic-power]'))button.onclick=()=>{if(!canInteract())return;const id=button.dataset.mimicPower;selectedToken=selectedToken?.sourcePower===id?null:{seat:state.turn,slot:0,powerId:'mimic',sourcePower:id};error='';renderGame();};
  for(const button of app.querySelectorAll('[data-token-seat]')){
    const token={seat:Number(button.dataset.tokenSeat),slot:Number(button.dataset.tokenSlot),powerId:button.dataset.powerId};
    const ready=button.classList.contains('playable');
    button.onclick=()=>{
      if(pending||performance.now()<suppressClickUntil)return;
      if(!ready){openPowerInfo(token.seat);return;}
      const chosen=selectedToken?.seat===token.seat&&selectedToken.slot===token.slot&&!selectedToken.sourcePower;
      selectedToken=chosen?null:token;error='';renderGame();
    };
    if(ready)button.onpointerdown=e=>beginTokenDrag(e,token,button);
  }
  for(const button of app.querySelectorAll('[data-tablet-pawn]'))button.onclick=()=>{
    const seat=Number(button.dataset.hoverSeat),f=Number(button.dataset.tabletPawn);
    if(canInteract()&&state.phase==='move'&&controlledPawns(state,state.turn).some(p=>p.actionFigure===f)){figure=f;renderGame();}
  };
  for(const button of app.querySelectorAll('[data-power-info]'))button.onclick=()=>openPowerInfo(Number(button.dataset.powerInfo));
  bind('finishMove','click',()=>submit('finishMove'));
  bind('undoTurn','click',()=>submit('undo'));bind('commitTurn','click',()=>submit('commit'));
  bind('matchSettings','click',()=>{clearDrag();syncMatchSettings();$('matchSettingsDialog').showModal();});
  syncMatchSettings();
}
function syncMatchSettings(){
  if(!state||room?.phase!=='game')return;
  const status=local?t('Локально'):connection==='offline'?t('Нет связи. Восстанавливаем…'):pending?t('Сохраняем…'):t('Онлайн');
  const turn=state.status==='placing'?t('Расстановка духов'):t('Ход ')+state.turnNumber;
  $('matchSettingsStatus').innerHTML=`<span>${esc(turn)}</span>${local?'':`<span class="match-code">${esc(session.code)}</span><span class="match-connection ${connection==='offline'?'offline':''} ${pending?'syncing':''}"><i aria-hidden="true"></i>${esc(status)}</span>`}`;
  $('resign').disabled=pending;
  syncBoardFocusButton();
}
bind('closeMatchSettings','click',()=>$('matchSettingsDialog').close());
bind('matchFullscreen','click',()=>{if(room?.phase!=='game')return;$('matchSettingsDialog').close();clearDrag();void boardFocus.toggle();});
bind('matchRules','click',()=>{$('matchSettingsDialog').close();dlg.showModal();});
bind('resign','click',()=>{if(room?.phase==='game'&&!pending){$('matchSettingsDialog').close();$('resignDialog').showModal();}});
function render(){remoteMotion.clear();renderRulesPowers(local?Object.keys(CREATURES):(room?availableCharacters(room,session?.seat):STARTER_IDS));hoverCard.reset();clearDrag();clearInterval(countdownTimer);if(room?.phase!=='game'){if(room?.phase!=='results')boardFocus.leaveMatch();for(const id of ['abilityDialog','resignDialog','matchSettingsDialog'])if($(id)?.open)$(id).close();if(app.querySelector('.board-first-game')&&dlg.open)dlg.close();}if(restoreState)renderRestore();else if(!room)renderLobby();else if(room.phase==='closed')renderClosed();else if(room.phase==='lobby'&&treeSeat!==null){if(cardId!==null)renderCharacterCard();else renderTree();}else if(['game','results'].includes(room.phase))renderGame();else renderRoomLobby();syncAnnouncements();}
bind('cancelResign','click',()=>$('resignDialog').close());
bind('confirmResign','click',()=>{const d=$('resignDialog');d.close();if(room?.phase==='game'&&!pending)void submit('resign');});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&session&&!local){wakePending=true;failedPolls=0;}schedule();});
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
    try{const result=await request({op:'state',code:session.code,auth:session.auth});accept(result,true);}catch(e){
      if(e.status===404||e.status===403){session=null;storeSession();error=e.message;}
      else {
        pending=false;restoreState={status:'error',message:e.message};render();
        return;
      }
    }
    pending=false;restoreState=null;
  }else if(session){session=null;storeSession();}
  render();schedule();
}
init();
