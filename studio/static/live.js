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
  window.connectStudioComments=function(project,board,status,confirmed){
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
    function send(){
      if(blocked||!queue.length||flight)return;
      if(!ready){report('Нет связи · комментарии ждут отправки');return}
      flight=++seq;
      if(project.live.bridge)parent.postMessage({studio:'patch',seq,ops:queue[0]},'*');
      else socket.send(JSON.stringify({seq,ops:queue[0]}));
      report('Сохраняю комментарии…');
    }
    function reconnect(){
      ready=false;flight=null;
      if(stopped)return;
      report(queue.length?'Не сохранено · скопируйте замечания':'Нет связи · повторяю подключение');
      setTimeout(connect,retry);retry=Math.min(15000,retry*2);
    }
    function connect(){
      if(stopped)return;
      try{socket=new WebSocket(url)}catch{return reconnect()}
      socket.onopen=()=>socket.send(JSON.stringify({key}));
      socket.onmessage=e=>receive(JSON.parse(e.data));
      socket.onclose=e=>{
        if(e.code===1008){stopped=true;report('Ссылка истекла · откройте новый холст или скопируйте замечания')}
        reconnect();
      };
    }
    function receive(msg){
        ready=true;retry=500;
        if(msg.ack&&msg.ack===flight){
          flight=null;
          if(msg.error){blocked=true;report('Не сохранено · '+msg.error);return}
          queue.shift();persist();
        }
        remote=msg;
        if(blocked)return;
        if(queue.length)send();
        else{
          apply();report(msg.ack?'Комментарии сохранены':'Комментарии синхронизируются');
        }
      };

    if(project.live.bridge){
      addEventListener('message',e=>{
        if(e.source===parent&&e.data?.studio==='state'&&flight&&e.data.ack===flight)receive(e.data);
      });
      ready=true;report('Комментарии через MCP');send();
    }else{report('Подключаю комментарии…');connect()}
    const timer=setInterval(apply,300);
    addEventListener('pagehide',()=>{stopped=true;clearInterval(timer);socket?.close()},{once:true});
    return (before,after)=>{
      const ops=changes(before,after);
      if(!ops.length)return;
      queue.push(ops);persist();send();
    };
  };
})();
