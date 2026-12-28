// A public, unguessable room channel carries only revision invalidations.
// HTTP remains authoritative; never apply a room state provided by a socket.
export function roomSyncDelay({connected=false,phase,countdownRemaining=0,failures=0,wake=false}={}){
  if(failures)return Math.min(60000,4000*2**Math.min(failures-1,4));
  if(wake)return 100;
  const normal=connected?60000:4000;
  return phase==='countdown'?Math.min(normal,Math.max(100,countdownRemaining+100)):normal;
}

export function createRoomRealtime({WebSocketImpl=globalThis.WebSocket,onStatus=()=>{},onRevision=()=>{},onReady=()=>{},setTimer=setTimeout,clearTimer=clearTimeout}={}){
  let config=null,ws=null,joined=false,retry=null,deadline=null,heartbeat=null,attempt=0,ref=0,awaiting=null;
  function status(value){if(joined!==value){joined=value;onStatus(value);}}
  function clearSocket(){
    clearTimer(deadline);clearTimer(heartbeat);deadline=heartbeat=null;awaiting=null;
    const old=ws;ws=null;
    if(old){try{old.close();}catch{}}
  }
  function stop(){
    config=null;clearTimer(retry);retry=null;attempt=0;clearSocket();status(false);
  }
  function failed(socket){
    if(ws!==socket)return;
    clearSocket();
    if(config&&retry===null){
      retry=setTimer(()=>{retry=null;open();},Math.min(30000,1000*2**Math.min(attempt++,5)));
    }
    status(false);
  }
  function open(){
    if(!config||!WebSocketImpl||ws||retry!==null)return;
    let socket;
    try{
      const url=new URL('/realtime/v1/websocket',config.url);
      if(url.protocol!=='https:')return;
      url.protocol='wss:';url.searchParams.set('apikey',config.key);url.searchParams.set('vsn','1.0.0');
      socket=new WebSocketImpl(url.toString());
    }catch{return;}
    ws=socket;const topic='realtime:'+config.topic,joinRef=String(++ref);
    function send(event,payload,channel,id,join=null){
      try{socket.send(JSON.stringify({event,payload,topic:channel,ref:id,join_ref:join}));}catch{failed(socket);}
    }
    function beat(){
      if(ws!==socket||!joined)return;
      if(awaiting!==null){failed(socket);return;}
      awaiting=String(++ref);send('heartbeat',{},'phoenix',awaiting);
      if(ws===socket)heartbeat=setTimer(beat,20000);
    }
    deadline=setTimer(()=>failed(socket),10000);
    socket.onopen=()=>{if(ws===socket)send('phx_join',{config:{broadcast:{ack:false,self:false},presence:{enabled:false},postgres_changes:[],private:false}},topic,joinRef,joinRef);};
    socket.onmessage=event=>{
      if(ws!==socket)return;
      let msg;try{msg=JSON.parse(event.data);}catch{return;}
      if(msg.topic==='phoenix'&&msg.event==='phx_reply'&&msg.ref===awaiting){awaiting=null;return;}
      if(msg.topic!==topic)return;
      if(msg.event==='phx_reply'&&msg.ref===joinRef&&!joined){
        if(msg.payload?.status!=='ok'){failed(socket);return;}
        clearTimer(deadline);deadline=null;attempt=0;status(true);
        if(ws===socket){heartbeat=setTimer(beat,20000);onReady();}
      }else if(msg.event==='phx_error'||msg.event==='phx_close'){failed(socket);}
      else if(joined&&msg.event==='broadcast'&&msg.payload?.event==='srub_revision'){
        const revision=msg.payload.payload?.revision;
        if(Number.isSafeInteger(revision)&&revision>=0)onRevision(revision);
      }
    };
    socket.onclose=()=>failed(socket);socket.onerror=()=>failed(socket);
  }
  return {
    connect(next){
      if(!next?.url||!next?.key||!next?.topic){stop();return;}
      if(config&&['url','key','topic'].every(k=>config[k]===next[k]))return;
      stop();config={...next};open();
    },
    stop
  };
}
