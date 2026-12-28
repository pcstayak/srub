// Fullscreen belongs to a persistent root, never to the rendered match DOM.
// Browsers that disallow the native API use a window-filling focus mode.
export function createBoardFocus(root,doc,onChange=()=>{}){
  let fallback=false,requesting=false,epoch=0;
  const active=()=>doc.fullscreenElement===root||fallback;
  const sync=()=>{
    root.classList.toggle('is-board-focus',fallback);
    onChange(active());
  };
  async function exit(){
    ++epoch;requesting=false;fallback=false;sync();
    if(doc.fullscreenElement===root){
      try{await doc.exitFullscreen();}catch{}
      sync();
    }
  }
  async function enter(){
    if(active()||requesting)return;
    const ticket=++epoch;
    requesting=true;
    try{
      if(typeof root.requestFullscreen==='function'&&doc.fullscreenEnabled!==false){
        await root.requestFullscreen();
        if(ticket!==epoch){
          if(doc.fullscreenElement===root)await doc.exitFullscreen();
          return;
        }
        if(doc.fullscreenElement===root){sync();return;}
      }
    }catch{}finally{
      if(ticket===epoch)requesting=false;
    }
    if(ticket===epoch){fallback=true;sync();}
  }
  doc.addEventListener('fullscreenchange',sync);
  return {
    active,isFallback:()=>fallback,
    toggle:()=>active()||requesting?exit():enter(),
    exit,
    leaveMatch:()=>{if(active()||requesting)void exit();}
  };
}
