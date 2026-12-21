(() => {
  const comments=marks=>marks.filter(m=>m.type==='comment'&&m.text);
  const index=marks=>new Map(comments(marks).map(m=>[m.id,m]));
  function changes(before,after){
    const a=index(before),b=index(after),ops=[];
    for(const id of new Set([...a.keys(),...b.keys()])){
      if(JSON.stringify(a.get(id))!==JSON.stringify(b.get(id))){
        ops.push({id,before:a.get(id)||null,after:b.get(id)||null});
      }
    }
    return ops;
  }
  window.studioCommentChanges=changes;
  window.connectStudioComments=function(project,board,status,confirmed,update=()=>{}){
    const {url,key}=project.live;
    let socket,ready=false,seq=0,flight=null,retry=500,remote=null,stopped=false,blocked=false;
    const queue=[];
    const cache='studio:unsent:'+project.viewScope+':'+project.id+':'+key.slice(-12);
    const report=text=>{status.textContent=text;status.style.color=/Нет связи|Не сохранено|истекла/.test(text)?'var(--destructive,#b44222)':''};
    const persist=()=>{
      try{
        if(queue.length)sessionStorage.setItem(cache,JSON.stringify(queue));
        else sessionStorage.removeItem(cache);
      }catch{}
    };
    try{
      const saved=JSON.parse(sessionStorage.getItem(cache));
      if(Array.isArray(saved))queue.push(...saved);
    }catch{}
    if(queue.length){
      const restored=index(project.marks);
      for(const ops of queue)for(const op of ops){
        if(op.after)restored.set(op.id,op.after);else restored.delete(op.id);
      }
      project.marks=[...project.marks.filter(m=>m.type!=='comment'),...restored.values()];
      board.receiveMarks(project);
    }
    function apply(){
      if(!remote||queue.length||board.busy())return;
      if(remote.revision>project.revision||remote.ack){
        project.marks=[...project.marks.filter(m=>m.type!=='comment'),...remote.comments];
        project.revision=remote.revision;
        confirmed(remote.comments);
        board.receiveMarks(project);
      }
      remote=null;
    }
    let batch=false;
    function refresh(){
      update(queue.reduce((n,ops)=>n+ops.length,0),!!flight,batch,blocked);
    }
    function send(force=false){
      refresh();
      if(batch&&!force&&queue.length&&!flight&&!blocked){report('Черновик · ещё не отправлено');return}
      if(blocked||!queue.length||flight)return;
      if(!ready){report('Нет связи · комментарии ждут отправки');return}
      flight=++seq;refresh();
      if(project.live.bridge)parent.postMessage({studio:'patch',seq,ops:queue[0]},'*');
      else socket.send(JSON.stringify({seq,ops:queue[0]}));
      report('Сохраняю комментарии…');
    }
    let handshake;
    function useBridge(){
      if(stopped||project.live.bridge)return;
      project.live.bridge=true;
      clearTimeout(handshake);
      if(socket){socket.onclose=socket.onmessage=socket.onopen=null;socket.close()}
      flight=null;ready=true;
      report('WebSocket недоступен · отправка через MCP');
      send();
    }
    function reconnect(){
      ready=false;flight=null;
      if(stopped)return;
      if(project.live.fallback)return useBridge();
      report(queue.length?'Не сохранено · скопируйте замечания':'Нет связи · повторяю подключение');
      setTimeout(connect,retry);retry=Math.min(15000,retry*2);
    }
    function connect(){
      if(stopped)return;
      try{socket=new WebSocket(url)}catch{return reconnect()}
      if(project.live.fallback)handshake=setTimeout(useBridge,4000);
      socket.onopen=()=>socket.send(JSON.stringify({key}));
      socket.onmessage=e=>{clearTimeout(handshake);receive(JSON.parse(e.data))};
      socket.onclose=e=>{
        if(e.code===1008){stopped=true;report('Ссылка истекла · откройте новый холст или скопируйте замечания')}
        reconnect();
      };
    }
    function receive(msg){
        ready=true;retry=500;
        if(msg.ack&&msg.ack===flight){
          flight=null;
          if(msg.error){blocked=true;refresh();report('Не сохранено · '+msg.error);return}
          queue.shift();persist();refresh();
        }
        remote=msg;
        if(blocked)return;
        if(queue.length)send();
        else{
          apply();report((msg.ack?'Сохранено':'Подключено')+(project.live.bridge?' · MCP':' · WebSocket'));
        }
      };

    if(project.live.bridge||project.live.fallback){
      addEventListener('message',e=>{
        if(project.live.bridge&&e.source===parent&&e.data?.studio==='state'&&flight&&e.data.ack===flight)receive(e.data);
      });
    }
    if(project.live.bridge){
      ready=true;report('Комментарии через MCP');send();
    }else{report('Подключаю комментарии…');connect()}
    const timer=setInterval(apply,300);
    addEventListener('pagehide',()=>{stopped=true;clearInterval(timer);socket?.close()},{once:true});
    const save=(before,after)=>{
      const ops=changes(before,after);
      if(!ops.length)return;
      if(project.live.bridge&&!flight&&queue.length){
        const merged=new Map();
        for(const op of [...queue.flat(),...ops]){
          const prior=merged.get(op.id);
          const change=prior?{...op,before:prior.before}:op;
          if(JSON.stringify(change.before)===JSON.stringify(change.after))merged.delete(op.id);
          else merged.set(op.id,change);
        }
        queue.length=0;
        if(merged.size)queue.push([...merged.values()]);
        else{blocked=false;report('Нет изменений')}
      }else queue.push(ops);
      persist();send();
    };
    save.batch=value=>{batch=value;send()};
    save.flush=()=>{blocked=false;send(true)};
    return save;
  };
})();
