// The same hover card supports mouse, keyboard and touch hold without stealing
// a drag or an ordinary tap. It lives in the persistent fullscreen root.
export const HOLD_MS=200;
export const DRAG_THRESHOLD=7;
export function movedBeyondHold(start,point){return Math.hypot(point.x-start.x,point.y-start.y)>=DRAG_THRESHOLD;}
export function placeHoverCard(anchor,card,viewport,gap=9){
  const x=Math.max(8,Math.min(viewport.width-card.width-8,anchor.left+(anchor.width-card.width)/2));
  const above=anchor.top-card.height-gap;
  const below=anchor.bottom+gap;
  const y=above>=8?above:below+card.height<=viewport.height-8?below:Math.max(8,Math.min(above,viewport.height-card.height-8));
  return {x,y};
}
export function createHoverCard({root,doc,contentFor,delay=HOLD_MS}){
  let node=null,anchor=null,held=null,timer=null,suppress=null;
  const target=e=>e.target?.closest?.('[data-hover-card]');
  function cancelTimer(){if(timer!==null)clearTimeout(timer);timer=null;}
  function hide(){cancelTimer();if(anchor)anchor.removeAttribute('aria-describedby');node?.remove();node=null;anchor=null;}
  function show(el){
    if(!el?.isConnected||doc.querySelector('dialog[open]'))return;
    const html=contentFor(el);if(!html)return;
    hide();anchor=el;
    node=doc.createElement('div');node.id='matchHoverCard';node.className='match-hover-card';node.role='tooltip';node.innerHTML=html;
    root.append(node);anchor.setAttribute('aria-describedby',node.id);
    const rect=placeHoverCard(el.getBoundingClientRect(),node.getBoundingClientRect(),{width:doc.documentElement.clientWidth,height:doc.documentElement.clientHeight});
    node.style.left=rect.x+'px';node.style.top=rect.y+'px';
  }
  root.addEventListener('pointerover',e=>{const el=target(e);if(e.pointerType==='mouse'&&!e.buttons&&el&&!el.contains(e.relatedTarget))show(el);});
  root.addEventListener('pointerout',e=>{const el=target(e);if(e.pointerType==='mouse'&&el&&el===anchor&&!el.contains(e.relatedTarget))hide();});
  root.addEventListener('focusin',e=>{const el=target(e);if(el?.matches(':focus-visible'))show(el);});
  root.addEventListener('focusout',e=>{if(target(e)===anchor)hide();});
  root.addEventListener('contextmenu',e=>{if(target(e))e.preventDefault();});
  root.addEventListener('pointerdown',e=>{
    hide();suppress=null;held=null;
    const el=target(e);if(!el||e.pointerType==='mouse'||!e.isPrimary||e.button!==0)return;
    held={id:e.pointerId,el,x:e.clientX,y:e.clientY,shown:false};
    timer=setTimeout(()=>{timer=null;if(held?.el===el&&el.isConnected){held.shown=true;show(el);}},delay);
  },true);
  doc.addEventListener('pointermove',e=>{
    if(held?.id!==e.pointerId)return;
    if(movedBeyondHold(held,{x:e.clientX,y:e.clientY})){hide();held=null;}
  },true);
  function end(e){
    if(held?.id!==e.pointerId)return;
    if(held.shown)suppress={el:held.el,until:performance.now()+500};
    held=null;hide();
  }
  doc.addEventListener('pointerup',end,true);
  doc.addEventListener('pointercancel',end,true);
  root.addEventListener('click',e=>{
    if(suppress&&performance.now()<suppress.until&&target(e)===suppress.el){e.preventDefault();e.stopImmediatePropagation();suppress=null;}
  },true);
  function reset(){hide();held=null;suppress=null;}
  doc.defaultView?.addEventListener('blur',reset);
  doc.defaultView?.addEventListener('resize',reset);
  return {hide,reset,show};
}
