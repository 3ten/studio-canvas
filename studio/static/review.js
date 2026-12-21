(() => {
  const css = document.createElement('style');
  css.textContent = `
  dialog.rv{position:fixed;inset:0;margin:auto;padding:0;width:min(1440px,97%);height:94%;max-height:94%;max-width:97%;border:1px solid #ccc6ba;border-radius:16px;background:#fcfaf6;color:#302d28;font:13px system-ui;overflow:hidden}
  .rv::backdrop{background:#17141188}
  .rv[open]{display:flex;flex-direction:column}
  .rv *{box-sizing:border-box}
  .rv .rv-row{display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:9px 12px;border-bottom:1px solid #e6e1d8}
  .rv button,.rv select,.rv input{color:inherit;background:white;margin:0;float:none;font:inherit;min-width:0;max-width:100%;border:1px solid #ded9ce;border-radius:8px;padding:7px;cursor:pointer}
  .rv button[aria-pressed=true],.rv button.primary{background:#a44227;color:white;border-color:#a44227}
  .rv button:hover{border-color:#a44227}
  .rv .rv-close{margin-left:auto}
  .rv .rv-stage{flex:1;min-height:90px;display:flex;gap:2px;position:relative;background:#d8d5cf;overflow:hidden;touch-action:none;cursor:grab}
  .rv .rv-pane{position:relative;overflow:hidden;flex:1;background:#edeae4}
  .rv .rv-sheet{position:absolute;transform-origin:0 0;background:white;box-shadow:0 1px 9px #0001}
  .rv .rv-sheet iframe,.rv .rv-sheet pre{border:0;width:100%;height:100%;margin:0;display:block;white-space:pre-wrap;overflow:auto}
  .rv .rv-slider{position:absolute;top:0;bottom:0;cursor:ew-resize;width:30px;transform:translateX(-50%);background:linear-gradient(to right,transparent 46%,#ac4023 46% 54%,transparent 54%);z-index:5;touch-action:none}
  .rv .rv-slider:after{content:"↔";position:absolute;top:47%;color:white;background:#ac4023;border-radius:50%;width:30px;text-align:center;line-height:30px;font-weight:bold}
  .rv .rv-side{padding:10px;overflow:auto;max-height:40%;border-top:1px solid #ddd}
  .rv .rv-side[hidden]{display:none}
  .rv .rv-side label{display:flex;align-items:center;gap:4px}
  .rv .rv-hot{position:absolute;border-radius:50%;transform:translate(-50%,-50%);background:#b84927;color:white;box-shadow:0 0 0 5px #b8492740;border:2px solid white;padding:0;width:32px;height:32px}
  .rv .rv-row select{max-width:210px}
  .rv .rv-row select.rv-pick{flex:1;max-width:none}
  .rv .rv-row strong{font-size:14px}
  .rv .rv-stage[data-dark=true] .rv-pane{background:#282828}
  .rv .rv-stage[data-dark=true] .rv-sheet{background:#181818;color:white}
  @media(max-width:550px){.rv .rv-row{padding:5px;gap:4px}.rv button,.rv select{padding:5px;font-size:12px}.rv .rv-row select{max-width:116px}}
  `;
  document.head.append(css);

  window.studioReview = function(project, preview, options={}) {
    const items = project.artifacts.flatMap(a=>a.versions.map((v,i)=>({a,v,i})));
    if (!items.length) return;
    const key='studio:review:2:'+(project.viewScope||'local')+':'+project.id;
    let state={mode:'side',split:50,zoom:1,x:0,y:0,device:'auto',theme:'light'};
    try { Object.assign(state,JSON.parse(localStorage.getItem(key))) } catch {}
    function remember(){try{localStorage.setItem(key,JSON.stringify(state))}catch{}}
    if(!['side','wipe'].includes(state.mode))state.mode='side';
    const get=id=>items.find(it=>it.v.id===Number(id));
    const last=a=>items.filter(it=>it.a===a).at(-1);
    const requested=project.comparison;
    const focus=project.artifacts.find(a=>a.id===options.artifact);
    let b=get(requested?.right||options.right)|| (focus&&last(focus)) || get(state.right) || items.at(-1);
    let a=get(requested?.left||options.left)||(!focus&&get(state.left))||
      items.filter(it=>it.a===b.a&&it!==b&&it.v.status==='approved').at(-1)||
      items.filter(it=>it.a===b.a&&it!==b).at(-1)||items.find(it=>it!==b)||b;
    let proto=options.proto||items.length===1, linking=false, drag=null;
    const dialog=document.createElement('dialog');
    dialog.className='rv';dialog.setAttribute('aria-label','Проверка экранов');
    document.body.append(dialog);
    const inlineRoot=document.getElementById('board');
    function sizeDialog(){
      if(!inlineRoot)return;
      dialog.style.inset="8px 0 auto";
      dialog.style.margin="0 auto";
      dialog.style.height=(inlineRoot.clientHeight+30)+"px";
    }
    sizeDialog();
    function el(parent,tag,cls,text){
      const node=document.createElement(tag);node.className=cls||'';
      if(text!=null)node.textContent=text;parent.append(node);return node;
    }
    function button(parent,text,fn,cls){
      const n=el(parent,'button',cls,text);n.type='button';n.onclick=fn;return n;
    }
    function select(parent,label,values,current,fn){
      const n=el(parent,'select');n.setAttribute('aria-label',label);
      for(const [id,title] of values)n.add(new Option(title,id));
      n.value=current;n.onchange=()=>fn(n.value);return n;
    }
    const bar=el(dialog,'div','rv-row');
    const side=button(bar,'Рядом',()=>setMode('side'));
    const wipe=button(bar,'Ползунок',()=>setMode('wipe'));
    const play=button(bar,'▶ Прототип',()=>setMode('play'));
    const devices={auto:null,phone:[390,844],tablet:[820,1180],desktop:[1440,900]};
    select(bar,'Устройство',[['auto','Оригинал'],['phone','Телефон'],['tablet','Планшет'],['desktop','Компьютер']],state.device,v=>{state.device=v;reset();draw()});
    select(bar,'Тема',[['light','Светлая'],['dark','Тёмная']],state.theme,v=>{state.theme=v;draw()});
    button(bar,'×',()=>dialog.close(),'rv-close').setAttribute('aria-label','Закрыть сравнение');
    const picks=el(dialog,'div','rv-row');
    const groups=[...new Set(project.artifacts.map(f=>f.section?.name).filter(Boolean))];
    if(groups.length)select(picks,'Раздел',[['','Все разделы'],...groups.map(g=>[g,g])],'',name=>{
      const list=variants().filter(([id])=>!name||get(id).a.section?.name===name);
      for(const n of [left,right]){
        n.replaceChildren(...list.map(([id,text])=>new Option(text,id)));
      }
      a=get(list[0][0]);b=get(list.at(-1)[0]);draw();
    });
    const labels={draft:'Черновик',review:'На проверке',approved:'Согласовано',implemented:'Реализовано'};
    const variants=()=>items.map(({a,v,i})=>[v.id,(a.section?a.section.name+' / ':'')+a.title+' · '+(requested?'#'+v.id:'v'+(i+1))+' · '+(labels[v.status]||'')]);
    const left=select(picks,'Слева',variants(),a.v.id,v=>{a=get(v);draw()});
    left.className='rv-pick';
    const swap=button(picks,'⇄',()=>{[a,b]=[b,a];draw()});
    const right=select(picks,'Справа',variants(),b.v.id,v=>{b=get(v);draw()});
    right.className='rv-pick';
    const stage=el(dialog,'div','rv-stage');
    const controls=el(dialog,'div','rv-row');
    button(controls,'−',()=>scale(.8));
    const pct=button(controls,'100%',()=>{reset();position()});
    button(controls,'+',()=>scale(1.25));
    button(controls,'Вместить',()=>{reset();position()});
    const hint=el(controls,'span');
    const panel=el(dialog,'div','rv-side');panel.hidden=true;
    if(options.action)button(controls,'Настроить экран',()=>{panel.hidden=!panel.hidden;settings()});
    let sheets=[],divider;
    function setMode(mode){
      proto=mode==='play';if(!proto)state.mode=mode;linking=false;draw();
    }
    function reset(){Object.assign(state,{x:0,y:0,zoom:1})}
    function scale(d){state.zoom=Math.min(12,Math.max(.25,state.zoom*d));position()}
    function position(){
      const w=stage.clientWidth,h=stage.clientHeight;
      if(!w||!h)return;
      const paneWidth=!proto&&state.mode==='side'?(w-2)/2:w;
      const base=proto?b.a:a.a;
      const [width,height]=devices[state.device]||[base.layout?.w||960,base.layout?.h||640];
      const factor=Math.min(paneWidth/width,h/height)*state.zoom;
      for(const {sheet,pane} of sheets){
        sheet.style.width=width+'px';sheet.style.height=height+'px';
        sheet.style.transform='translate('+(paneWidth/2-(.5+state.x)*width*factor)+'px,'+(h/2-(.5+state.y)*height*factor)+'px) scale('+factor+')';
      }
      if(divider){
        sheets[1].pane.style.clipPath='inset(0 0 0 '+state.split+'%)';
        divider.style.left=state.split+'%';divider.setAttribute('aria-valuenow',Math.round(state.split));
      }
      pct.textContent=Math.round(state.zoom*100)+'%';remember();
    }
    function split(n){state.split=Math.max(0,Math.min(100,n));position()}
    function draw(){
      stage.replaceChildren();sheets=[];divider=null;
      left.hidden=swap.hidden=proto;
      left.value=a.v.id;right.value=b.v.id;
      if(!proto){state.left=a.v.id;state.right=b.v.id;}
      for(const [btn,enabled] of [[side,!proto&&state.mode==='side'],[wipe,!proto&&state.mode==='wipe'],[play,proto]])btn.setAttribute('aria-pressed',String(enabled));
      stage.dataset.dark=state.theme==='dark';
      hint.textContent=proto?'Нажмите на точку перехода':'Общий масштаб · тяните для перемещения';
      for(const item of proto?[b]:[a,b]){
        const pane=el(stage,'div','rv-pane');
        const sheet=el(pane,'div','rv-sheet');
        const node=preview({...item.a,versions:[item.v]});
        if(node.tagName==='IFRAME'){
          const dark=state.theme==='dark';
          node.srcdoc+='<style>:root{color-scheme:'+state.theme+'}html{background:'+(dark?'#181818':'white')+';color:'+(dark?'#eee':'#222')+'}</style><script>document.documentElement.dataset.theme="'+state.theme+'";document.documentElement.classList.toggle("dark",'+dark+')<\\/script>';
        }
        node.style.pointerEvents=proto&&!linking?'auto':'none';sheet.append(node);
        sheets.push({pane,sheet});
        if(proto&&!linking)for(const link of project.links||[]){
          if(link.source!==item.a.id)continue;
          const dest=project.artifacts.find(it=>it.id===link.target);if(!dest)continue;
          const n=button(sheet,'↗',()=>{b=last(dest);reset();draw()},'rv-hot');
          n.title=link.label+' → '+dest.title;n.setAttribute('aria-label',n.title);
          n.style.left=link.u*100+'%';n.style.top=link.v*100+'%';
        }
      }
      if(!proto&&state.mode==='wipe'){
        sheets[1].pane.style.cssText='position:absolute;inset:0';
        divider=el(stage,'div','rv-slider');divider.tabIndex=0;
        divider.setAttribute('role','slider');divider.setAttribute('aria-label','Граница сравнения');
        divider.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();split(state.split+(e.key==='ArrowRight'?2:-2))}};
      }
      position();if(!panel.hidden)settings();
    }
    stage.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.002))};
    stage.onpointerdown=e=>{
      if(e.target.closest('button'))return;
      if(linking){
        const rect=sheets[0].sheet.getBoundingClientRect();
        const u=(e.clientX-rect.x)/rect.width,v=(e.clientY-rect.y)/rect.height;
        if(u>=0&&u<=1&&v>=0&&v<=1){
          const link=linking;linking=false;
          action('connect',{...link,u,v},result=>project.links.push({...link,id:result.id,source:link.artifact,u,v}));
        }
        return;
      }
      const rect=sheets[0].sheet.getBoundingClientRect();
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,cx:state.x,cy:state.y,w:rect.width,h:rect.height,slider:e.target===divider};
      stage.setPointerCapture(e.pointerId);
    };
    stage.onpointermove=e=>{
      if(!drag||drag.id!==e.pointerId)return;
      if(drag.slider)return split(100*(e.clientX-stage.getBoundingClientRect().left)/stage.clientWidth);
      state.x=drag.cx-(e.clientX-drag.x)/drag.w;state.y=drag.cy-(e.clientY-drag.y)/drag.h;position();
    };
    stage.onlostpointercapture=()=>drag=null;
    async function action(name,data,apply){
      try{const result=await options.action(name,data);apply(result);options.changed?.();draw()}
      catch(e){hint.textContent=e.message}
    }
    function settings(){
      panel.replaceChildren();
      const frame=b.a, row=el(panel,'div','rv-row');
      el(row,'strong','',frame.title);
      const input=(parent,title,value='')=>{
        const n=el(parent,'input');n.placeholder=title;n.setAttribute('aria-label',title);n.value=value;return n;
      };
      const section=input(row,'Название раздела',frame.section?.name);
      button(row,'Назначить раздел',()=>action('create_section',{name:section.value,artifacts:[frame.id]},s=>frame.section=s));
      const src=el(panel,'div','rv-row');
      const widget=input(src,'Путь к виджету',frame.source?.widget);
      const test=input(src,'Путь к тесту',frame.source?.test);
      const commit=input(src,'Коммит',frame.source?.revision);
      button(src,'Сохранить привязку',()=>action('source',{artifact:frame.id,widget:widget.value,test:test.value,commit:commit.value},()=>frame.source={widget:widget.value,test:test.value,revision:commit.value}));
      const dest=project.artifacts.filter(it=>it!==frame);
      if(!dest.length)return;
      const links=el(panel,'div','rv-row');
      const target=select(links,'Куда перейти',dest.map(it=>[it.id,it.title]),dest[0].id,()=>{});
      const label=input(links,'Название действия');
      button(links,'Указать точку',()=>{
        linking={artifact:frame.id,target:Number(target.value),label:label.value||'Перейти'};
        proto=true;panel.hidden=true;draw();hint.textContent='Нажмите на элемент экрана';
      });
      for(const link of project.links||[])if(link.source===frame.id)
        button(links,link.label+' ×',()=>action('disconnect',{link:link.id},()=>project.links=project.links.filter(it=>it!==link)));
    }
    const resize=new ResizeObserver(()=>{sizeDialog();position()});resize.observe(stage);
    if(inlineRoot)resize.observe(inlineRoot);
    dialog.onclose=()=>{resize.disconnect();dialog.remove()};
    dialog.showModal();draw();
  };
})();
