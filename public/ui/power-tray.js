// Reserve layout is presentation state only. All counts and legality come
// from the engine. A per-browser hint leaves the particular token just used
// in its empty well instead of shifting other identical tokens around.
export const MAX_INDIVIDUAL_TOKENS=5;

export function powerTray(info,previous=null,preferredSlot=null){
  const {power,remaining,maxUses}=info;
  const stacked=maxUses===null||maxUses>MAX_INDIVIDUAL_TOKENS;
  const count=stacked?1:maxUses;
  const filled=stacked?(remaining===null||remaining>0?1:0):remaining;
  let occupied=previous?.powerId===power.id&&previous.maxUses===maxUses&&previous.occupied.length===count
    ?[...previous.occupied]:Array.from({length:count},(_,i)=>i<filled);
  while(occupied.filter(Boolean).length>filled){
    const slot=Number.isInteger(preferredSlot)&&occupied[preferredSlot]?preferredSlot:occupied.lastIndexOf(true);
    occupied[slot]=false;
  }
  while(occupied.filter(Boolean).length<filled){
    const slot=Number.isInteger(preferredSlot)&&occupied[preferredSlot]===false?preferredSlot:occupied.indexOf(false);
    occupied[slot]=true;
  }
  return {powerId:power.id,maxUses,occupied,stacked,count:remaining};
}

export function playablePowerTargets(options,powerId){
  // No fallback to construction: an unavailable or exhausted token has no
  // destinations, rather than accidentally consuming a standard build.
  return options.filter(a=>a.powerId===powerId);
}
