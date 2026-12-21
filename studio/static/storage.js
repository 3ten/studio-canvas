window.studioStorage = function(project, clientId, restore) {
  const box=document.createElement('dialog');
  box.style.cssText='max-width:min(440px,94vw);margin:auto;padding:24px;border:1px solid #ccc;border-radius:16px;background:#fcfaf6;color:#302d28';
  box.innerHTML=`<h3>Копии проекта</h3><p>Копия включает все версии, заметки и пути к коду. Импорт создаёт отдельный проект.</p>
    <button>Сохранить файл</button> <button>Открыть файл</button>
    <hr style="margin:18px 0"><h3>Google Drive</h3>
    <p>Можно сохранить файл в папку Google Drive на компьютере или подключить Диск через браузер. Автоматической синхронизации нет.</p>
    <input placeholder="Google OAuth Client ID" style="width:100%;margin:12px 0;padding:8px">
    <button>Загрузить на Диск</button> <button>Выбрать с Диска</button>
    <div></div><p role="status"></p><button>Закрыть</button>`;
  document.body.append(box);box.showModal();
  box.onclose=()=>box.remove();
  for(const btn of box.querySelectorAll('button'))btn.className='btn btn-secondary btn-xs';
  const [save,open,upload,list,close]=box.querySelectorAll('button');
  const status=box.querySelector('[role=status]'),files=box.querySelector('div'),id=box.querySelector('input');
  id.value=clientId||'';
  save.disabled=upload.disabled=!project;
  close.onclick=()=>box.close();
  const filename=()=>project.name+' '+new Date().toISOString().replaceAll(':','-')+'.studio.json';
  const snapshot=()=>new Blob([JSON.stringify({format:'studio-board-1',board:project})],{type:'application/json'});
  function run(btn,fn){
    btn.onclick=async()=>{
      btn.disabled=true;status.textContent='';
      try{await fn()}catch(e){if(e.name!=='AbortError')status.textContent=e.message}
      finally{btn.disabled=false}
    };
  }
  run(save,async()=>{
    if(window.showSaveFilePicker){
      const handle=await showSaveFilePicker({suggestedName:filename()});
      const stream=await handle.createWritable();await stream.write(snapshot());await stream.close();return;
    }
    const a=document.createElement('a');a.download=filename();a.href=URL.createObjectURL(snapshot());a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  });
  async function load(data){await restore(data);box.close()}
  const file=document.createElement('input');file.type='file';file.accept='.json';
  open.onclick=()=>{file.value='';file.click()};
  file.onchange=async()=>{try{await load(JSON.parse(await file.files[0].text()))}catch(e){status.textContent=e.message}};
  async function authorize(){
    if(!id.value.trim())throw Error('Укажите Client ID или используйте сохранение в папку Диска');
    if(!window.google?.accounts?.oauth2)await new Promise((ok,fail)=>{
      const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';
      s.onload=ok;s.onerror=()=>fail(Error('Не удалось подключить Google'));document.head.append(s);
    });
    const token=await new Promise((ok,fail)=>google.accounts.oauth2.initTokenClient({
      client_id:id.value.trim(),scope:'https://www.googleapis.com/auth/drive.file',
      callback:r=>r.access_token?ok(r.access_token):fail(Error(r.error)),error_callback:e=>fail(Error(e.type))
    }).requestAccessToken());
    return async(url,opts={})=>{
      const r=await fetch(url,{...opts,headers:{...opts.headers,Authorization:'Bearer '+token}});
      if(!r.ok)throw Error('Google Drive · '+r.status);
      return r;
    };
  }
  run(upload,async()=>{
    const drive=await authorize();
    const res=await drive('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable',{
      method:'POST',headers:{'Content-Type':'application/json','X-Upload-Content-Type':'application/json'},
      body:JSON.stringify({name:filename(),appProperties:{studio:'1'}})});
    const url=new URL(res.headers.get('Location'));
    if(url.origin!=='https://www.googleapis.com')throw Error('Неизвестный адрес загрузки');
    await drive(url,{method:'PUT',body:snapshot()});status.textContent='Копия сохранена на Диске';
  });
  run(list,async()=>{
    files.replaceChildren();
    const drive=await authorize();
    const params=new URLSearchParams({q:"trashed=false and appProperties has { key='studio' and value='1' }",orderBy:'modifiedTime desc',fields:'nextPageToken,files(id,name)'});
    do {
      const data=await (await drive('https://www.googleapis.com/drive/v3/files?'+params)).json();
      for(const f of data.files){
        const btn=document.createElement('button');btn.textContent=f.name;btn.className='btn btn-ghost';
        files.append(btn);run(btn,async()=>load(await (await drive('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(f.id)+'?alt=media')).json()));
      }
      if(!data.nextPageToken)break;
      params.set('pageToken',data.nextPageToken);
    }while(box.open);
    if(!files.children.length)status.textContent='Копий пока нет';
  });
};
