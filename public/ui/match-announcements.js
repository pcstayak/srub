// Announce transitions, not renders. Each client uses its own perspective;
// no message is synchronized or injected into the board layout.
export function announcementSnapshot(room,epoch){
  if(!room)return null;
  const game=room.game;
  return {id:epoch+':'+room.matchNumber,phase:room.phase,status:game?.status,turn:game?.turn,turnNumber:game?.turnNumber,placementCount:game?.placementCount,playerCount:game?.players?.length,winner:room.result?.winner,eliminated:game?.eliminated??[],skipped:game?.skipped??[]};
}
export function announcementEvents(prev,next){
  if(!next)return [];
  if(next.phase==='results'&&prev?.phase==='game'&&prev.id===next.id)return [{kind:'result',seat:next.winner}];
  if(next.phase!=='game')return [];
  const entering=prev?.phase!=='game'||prev.id!==next.id;
  const changed=entering||next.turn!==prev.turn||next.turnNumber!==prev.turnNumber||next.status!==prev.status||next.placementCount!==prev.placementCount;
  const events=(next.eliminated??[]).filter(seat=>!(prev?.eliminated??[]).includes(seat)&&!entering).map(seat=>({kind:'eliminated',seat}));
  if(entering&&next.status==='placing'&&next.placementCount===0)events.push({kind:'start'});
  if(changed){for(const seat of next.skipped??[])events.push({kind:'skipped',seat});events.push(next.status==='placing'?{kind:'placement',seat:next.turn,shared:next.playerCount===3&&next.placementCount===3}:{kind:'turn',seat:next.turn});}
  return events;
}
export function placementAnnouncement(event,name,acting,translate){
  return {title:name,subtitle:translate(event.shared?(acting?'Поставьте угольного духа':'Ставит угольного духа'):(acting?'Поставьте своего духа':'Ставит духа'))};
}
export function turnAnnouncement(name,mine,translate){
  return mine?translate('Ваш ход'):translate('Ход: ')+name;
}
// Haptic feedback follows authoritative turn transitions only, not re-renders,
// repeated polls, intermediate actions or the result. Unsupported devices no-op.
export function turnHaptic(events,viewerSeat,device=globalThis.navigator){
  if(viewerSeat==null||!events.some(e=>(e.kind==='turn'||e.kind==='placement')&&e.seat===viewerSeat)||typeof device?.vibrate!=='function')return false;
  try{return device.vibrate(45);}catch{return false;}
}
export function createAnnouncements(root,doc,textFor){
  let node=null,timer=null,queue=[];
  function clear(){clearTimeout(timer);timer=null;queue=[];node?.remove();node=null;}
  function next(){
    node?.remove();node=null;
    const event=queue.shift();if(!event){timer=null;return;}
    node=doc.createElement('div');node.className='match-announcement announcement-'+event.kind;
    node.setAttribute('role','status');node.setAttribute('aria-live','polite');
    const content=textFor(event);
    if(typeof content==='string')node.textContent=content;
    else{
      const title=doc.createElement('div'),subtitle=doc.createElement('div');
      title.className='announcement-player';title.textContent=content.title;
      subtitle.className='announcement-instruction';subtitle.textContent=content.subtitle;
      node.append(title,subtitle);
    }
    root.append(node);
    timer=setTimeout(next,event.kind==='result'?1450:event.kind==='start'?1000:event.kind==='placement'?1300:850);
  }
  return {clear,show(events){if(!events.length)return;clear();queue=[...events];next();}};
}
