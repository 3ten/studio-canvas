(() => {
  const css = document.createElement('style');
  css.textContent = `
  dialog.rv{position:fixed;inset:0;margin:auto;padding:0;width:min(1440px,97%);height:94%;max-height:94%;max-width:97%;border:1px solid #ccc6ba;border-radius:16px;background:#fcfaf6;color:#302d28;font:13px system-ui;overflow:hidden}
  dialog.rv,.rv *{-webkit-user-select:none;user-select:none}
  .rv iframe,.rv img{-webkit-user-drag:none}
  .rv :is(input,textarea,[contenteditable=true]){-webkit-user-select:text;user-select:text}
  .rv [hidden]{display:none!important}
  .rv .rv-label{position:absolute;top:8px;left:8px;padding:4px 9px;border-radius:20px;box-shadow:0 1px 5px #0002;background:#fff;color:#302d28;pointer-events:none}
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
  .rv .rv-slider{position:absolute;top:0;bottom:0;cursor:ew-resize;left:0;width:30px;will-change:transform;background:linear-gradient(to right,transparent 46%,#ac4023 46% 54%,transparent 54%);z-index:5;touch-action:none}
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
  .rv .rv-palette{background:#f5f1eb}
  .rv button:focus:not(:focus-visible){outline:none}
  .rv button:disabled{cursor:default}
  .rv .rv-row{row-gap:7px}
  .rv .rv-label{font-size:12px;font-weight:550}
  .rv .rv-row span{font-size:12px;color:#72695f}
  .rv .rv-row button,.rv select{min-height:31px}
  .rv .rv-row .rv-close{font-size:18px;line-height:1;width:32px}
  @media(max-width:550px){.rv .rv-row{padding:5px;gap:4px}.rv button,.rv select{padding:5px;font-size:12px}.rv .rv-row select{max-width:116px}}
  dialog.rv{outline:none;background:#fcf9f4;border:1px solid #dfd6c7;border-radius:14px;color:#302d28;font:12px system-ui}
  .rv .rv-row{border-color:#e6ded2;padding:7px 10px;gap:6px}
  .rv .rv-top{flex-wrap:nowrap;padding:9px 22px 9px 15px}
  .rv .rv-top .rv-name{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13px;font-weight:600;letter-spacing:-.25px}
  .rv .rv-row :is(button,select){border:none;border-radius:7px;background:#f3eee6;padding:5px 8px;min-height:29px;font:500 12px system-ui;color:#433d36}
  .rv .rv-row :is(button,select):hover{background:#eee5d9}
  .rv .rv-row :is(button,select):focus-visible{outline:2px solid #b94d2f;outline-offset:1px}
  .rv .rv-top select{background:transparent;max-width:110px;padding:4px}
  .rv .rv-top select.rv-mode,.rv .rv-row button[aria-pressed=true]{background-color:#f6e5dd;color:#a8482c;padding:5px 8px}
  .rv .rv-top .rv-close{margin:0;background:transparent;font-size:20px;line-height:1}
  .rv .rv-scale{display:flex;align-items:center;border-left:1px solid #dfd6c7;padding-left:6px}
  .rv .rv-scale button{background:transparent;font-size:16px;min-width:24px;padding:3px}
  .rv .rv-scale button:nth-child(2){font-size:12px;min-width:42px}
  .rv .rv-stage{background:#e0d9ce}
  .rv .rv-pane{background:#f6f2ea radial-gradient(#dfd8cc 1px,transparent 1.2px) 0 0/19px 19px}
  .rv .rv-top{background:#fcf9f4}
  .rv .rv-top .rv-close{margin-right:12px}
  .rv .rv-top .rv-mode{font-weight:600}
  .rv .rv-sheet{border-radius:8px;overflow:hidden;box-shadow:0 2px 8px #1f28340d,0 0 0 1px #1f283410}
  .rv .rv-row:has(>span:only-child:empty){display:none}
  .rv .rv-palette{background:#fcf9f4}
  @media(max-width:620px){
    .rv .rv-top{flex-wrap:wrap;gap:4px;padding:6px 10px}
    .rv .rv-top .rv-name{flex:1;min-width:0}
    .rv .rv-top .rv-close{order:1;margin-right:10px}
    .rv .rv-top select:not(.rv-mode),.rv .rv-scale{order:2}
    .rv .rv-scale{margin-left:auto}
    .rv .rv-top:after{content:"";order:1;flex-basis:100%;height:0}
    .rv .rv-row :is(button,select){font-size:11px;padding:4px}
  }
  dialog.rv .rv-row select,dialog.rv .rv-row select:hover,.sc-root .sc-review-menu select,.sc-root .sc-review-menu select:hover{
    appearance:none;-webkit-appearance:none;
    padding-inline:9px 27px;
    background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M2.5 4.5 6 8l3.5-3.5' fill='none' stroke='%236d645b' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
    background-position:right 9px center;background-size:12px 12px;background-repeat:no-repeat;
  }
  dialog.rv .rv-top select{max-width:126px;field-sizing:content;flex-shrink:0}
  dialog.rv .rv-top select.rv-mode{padding-inline:10px 27px}
  @media(max-width:370px){dialog.rv .rv-top select{padding-inline:5px 22px;background-position:right 6px center}}
  .rv .rv-palette{gap:7px;padding:10px 14px;background:#fcf9f4}
  .rv .rv-palette button,.rv .rv-palette button[aria-pressed=true]{
    display:inline-flex;align-items:center;gap:7px;border-radius:20px;padding:5px 10px 5px 6px;
    background:#fffefa;color:#5f5950;border:1px solid #e4ded5;font:500 12px system-ui;min-height:32px;
  }
  .rv .rv-palette button:before{content:"";width:18px;height:18px;border-radius:50%;box-shadow:inset 0 0 0 1px #0001;
    background:linear-gradient(130deg,var(--bg-chip) 48%,var(--accent-chip) 49% 73%,var(--ink-chip) 74%)}
  .rv .rv-palette button[aria-pressed=true]{color:#83341e;border-color:#dc9a80;background:#fff2eb}
  .rv .rv-palette button[aria-pressed=true]:after{content:"";width:8px;height:4px;transform:translateY(-1px) rotate(-45deg);border:solid #b94d2f;border-width:0 0 1.7px 1.7px}
  .rv .rv-palette button:hover{border-color:#b94d2f}
  .rv .rv-palette .rv-count{margin-left:auto;font-size:11px}
  @media(max-width:610px){.rv .rv-palette{gap:4px;padding:6px}.rv .rv-palette button,.rv .rv-palette button[aria-pressed=true]{font-size:11px;gap:4px;padding:4px 7px}.rv .rv-palette button:before{width:14px;height:14px}}
  @media(max-width:390px){.rv .rv-palette{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}.rv .rv-palette button{justify-content:center}.rv .rv-palette .rv-count{text-align:center;margin:0}}
  .sc-review-menu select[hidden]{display:none!important}
  .rv .rv-top button.sc-choice,.sc-review-menu button.sc-choice{display:flex;align-items:center;gap:7px;background:transparent;white-space:nowrap;flex:none;padding:5px 8px}
  .sc-choice:after{content:"";width:5px;height:5px;border:solid currentColor;border-width:0 1.5px 1.5px 0;transform:translateY(-1px) rotate(45deg);margin:0 2px}
  .sc-choice:is(:hover,[aria-expanded=true]){background:#eee5d9!important}
  .sc-choice svg,.sc-options svg{display:block;width:18px;height:18px;flex:none}
  .sc-options[popover]{position:fixed;inset:auto;margin:0;padding:5px;width:min(224px,94vw);border:1px solid #ded5c9;border-radius:13px;background:#fffdf9;color:#38312b;box-shadow:0 10px 32px #38261222,0 2px 6px #3826120b;overflow:auto;scrollbar-width:thin;box-sizing:border-box}
  .sc-options[popover] button{display:flex;flex-flow:row nowrap;white-space:nowrap;box-sizing:border-box;align-items:center;gap:10px;width:100%;height:39px;padding:0 10px;text-align:left;background:transparent;border:0;border-radius:8px;font:500 12px system-ui;color:inherit}
  .sc-options[popover] button:is(:hover,:focus-visible){background:#f4efe8}
  .sc-options[popover] button[aria-checked=true]{background:#f9ebe3;color:#9e4023}
  .sc-options button:after{content:"";width:9px;height:5px;flex:none}
  .sc-options button[aria-checked=true]:after{border:solid currentColor;border-width:0 0 1.6px 1.6px;transform:translateY(-1px) rotate(-45deg)}
  .sc-options[popover] button[role=menuitem]{margin-top:9px;position:relative}
  .sc-options[popover] button[role=menuitem]:before{content:"";position:absolute;inset:-5px 5px auto;height:1px;background:#e6ded2}
  .sc-options small{margin-left:auto;font:11px system-ui;color:#776e64;font-variant-numeric:tabular-nums}
  .sc-options svg{width:23px;height:23px}
  @media(max-width:620px){.rv .rv-top .sc-choice{order:2}}
  @media(max-width:760px){.sc-choice span{display:none}}
  dialog.rv[open]{background:#f6f2ea radial-gradient(#dfd8cc 1px,transparent 1.2px) 0 0/19px 19px;container-type:inline-size}
  dialog.rv .rv-top,dialog.rv .rv-palette{
    position:relative;z-index:6;flex:none;align-self:center;width:min(860px,calc(100% - 20px));box-sizing:border-box;
    max-width:calc(100% - 20px);margin:10px auto 0;padding:5px;gap:4px;
    background:#fffdf9;border:1px solid #ded6ca;border-radius:15px;
    box-shadow:0 3px 10px #392a1710,0 1px 2px #392a170a;flex-wrap:nowrap
  }
  dialog.rv .rv-top:after{display:none}
  dialog.rv .rv-top>*{order:0;margin:0}
  dialog.rv .rv-top .rv-close{margin:0;order:3;flex:none}
  dialog.rv .rv-top .rv-scale{order:2;margin:0;flex:none}
  dialog.rv .rv-top .sc-choice{order:1}
  dialog.rv .rv-top .rv-name{display:none}
  dialog.rv .rv-top .rv-versions,dialog.rv .rv-top .rv-tools{display:flex;align-items:center;min-width:0;gap:2px;flex:1 1 0}
  dialog.rv .rv-top .rv-tools{justify-content:flex-start}
  dialog.rv .rv-top .rv-tools .rv-scale{margin-left:auto}
  dialog.rv .rv-top .rv-tools .sc-choice{padding:5px 6px;gap:5px}
  dialog.rv .rv-top .rv-tools .rv-scale button:nth-child(2){width:49px;font-variant-numeric:tabular-nums}
  dialog.rv .rv-top .rv-versions button,dialog.rv .rv-top .rv-tools :is(.rv-scale button,.rv-close){display:grid;place-items:center;padding:0}
  dialog.rv .rv-top .rv-versions button{width:28px;background:transparent}
  dialog.rv .rv-top .rv-versions button:hover,dialog.rv .rv-top .rv-tools :is(.rv-scale button,.rv-close):hover{background:#f3eee6}
  dialog.rv .rv-top .rv-versions select:last-child{max-width:100%}
  dialog.rv .rv-top .rv-versions select{flex:1 1 auto;min-width:0;max-width:210px;text-overflow:ellipsis;field-sizing:content;background-color:transparent;font-weight:550}
  dialog.rv .rv-top .rv-versions select:hover{background-color:#f5efe7}
  dialog.rv .rv-top .rv-versions button{flex:none}
  .rv .rv-modes{display:flex;flex:none;background:#f3eee6;border-radius:10px;padding:3px;gap:1px}
  dialog.rv .rv-modes button,dialog.rv .rv-modes button[aria-pressed=true]{display:grid;place-items:center;padding:0;width:36px;height:32px;min-height:0;background:transparent;color:#70695f}
  .rv .rv-modes svg{display:block;flex:none}
  dialog.rv .rv-modes button:hover{background:#eae2d7}
  dialog.rv .rv-modes button[aria-pressed=true]{background:#fff;color:#a93e20;box-shadow:0 1px 3px #4d301a24}
  dialog.rv .rv-palette{margin:7px auto 3px;border-radius:15px;flex-wrap:wrap;justify-content:center}
  dialog.rv .rv-palette .rv-count:empty{display:none}
  dialog.rv .rv-palette .rv-count{margin:0 6px}
  dialog.rv .rv-stage{margin-top:5px}
  dialog.rv:has(.rv-stage[data-dark=true]){background:#282828}
  dialog.rv .rv-versions select:focus:not(:focus-visible){outline:none}
  dialog.rv .rv-palette button{flex:1 1 0;justify-content:center;border-radius:10px}
  dialog.rv .rv-palette button[aria-pressed=true]{border-radius:10px}
  dialog.rv .rv-palette .rv-count{flex-basis:100%;text-align:center}
  @container(max-width:875px){.rv-top .sc-choice span{display:none}}
  @container(max-width:730px){dialog.rv .rv-top .rv-tools .sc-choice:after{display:none}}
  @container(max-width:700px){
    dialog.rv .rv-top,dialog.rv .rv-palette{width:calc(100% - 12px);max-width:calc(100% - 12px)}
    dialog.rv .rv-top{flex-wrap:wrap;justify-content:space-between;margin-top:6px}
    dialog.rv .rv-top .rv-versions{flex-basis:100%}
    dialog.rv .rv-top .rv-tools{flex:auto}
    dialog.rv .rv-top .rv-tools .sc-choice{padding:3px}
    dialog.rv .rv-top .rv-scale{padding-left:2px}
    dialog.rv .rv-modes button,dialog.rv .rv-modes button[aria-pressed=true]{width:28px}
  }
  @container(max-width:480px){
    dialog.rv .rv-palette{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}
    dialog.rv .rv-palette .rv-count{grid-column:1/-1}
    dialog.rv .rv-top .rv-tools{gap:0}
    dialog.rv .rv-top .rv-tools .rv-close{width:25px}
    dialog.rv .rv-top .rv-tools .rv-scale button:nth-child(2){width:42px}
    dialog.rv .rv-modes button,dialog.rv .rv-modes button[aria-pressed=true]{width:24px}
  }
  `;
  document.head.append(css);

  const themes={
    light:['Light','#f6f7fa','#ffffff','#192236','#425cda'],
    green:['Green','#e5f4eb','#f8fff9','#143d2d','#08784e'],
    dark:['Dark','#20232b','#303540','#f1f3fc','#a2adff'],
    black:['Black','#000000','#151515','#ffffff','#ffc755'],
    brand:['Custom','#fffaf1','#ffffff','#302d28','#a44227']
  };
  function applyTheme(node,name,tokens={}){
    const [,background,surface,ink,accent]=themes[name];
    const colors={background,surface,ink,accent};
    if(name==='brand')for(const k of Object.keys(colors)){
      if(/^#[a-f0-9]{6}$/i.test(tokens[k]))colors[k]=tokens[k];
    }
    const dark=parseInt(colors.background.slice(1,3),16)*.299+parseInt(colors.background.slice(3,5),16)*.587+parseInt(colors.background.slice(5),16)*.114<128;
    const font=['Georgia','Arial','monospace'].includes(tokens.font)?tokens.font:'system-ui';
    const radius=Number.isFinite(tokens.radius)?tokens.radius:12;
    if(node.tagName!=='IFRAME'){
      Object.assign(node.style,{background:colors.background,color:colors.ink,fontFamily:font});return;
    }
    node.srcdoc+=`<style>:root{color-scheme:${dark?'dark':'light'};--studio-bg:${colors.background};--studio-surface:${colors.surface};--studio-text:${colors.ink};--studio-accent:${colors.accent};--studio-radius:${radius}px;--studio-font:${font}}
      :where(html,body){background:var(--studio-bg);color:var(--studio-text);font-family:var(--studio-font)}
      :where(button,input,select){accent-color:var(--studio-accent)}
      </style><script>document.documentElement.dataset.theme="${name}";document.documentElement.classList.toggle("dark",${dark});window.dispatchEvent(new Event('studio-theme'))<\/script>`;
  }

  const isImage=content=>/<img[^>]+src=["']data:image/i.test(content)&&!/<(?:button|main|section|nav|form)\b/i.test(content);
  function enhancePicker(select,project,size){
    if(!select.parentNode?.append || !select.showPopover)return;
    const label=select.getAttribute('aria-label');
    const trigger=document.createElement('button'),menu=document.createElement('div');
    trigger.type='button';trigger.className='sc-choice';
    trigger.setAttribute('aria-haspopup','menu');
    trigger.setAttribute('aria-expanded','false');
    menu.popover='auto';menu.className='sc-options';
    menu.setAttribute('role','menu');menu.setAttribute('aria-label',label);
    select.hidden=true;select.after(trigger,menu);
    const paths={
      auto:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
      phone:'M8 2h8q2 0 2 2v16q0 2-2 2H8q-2 0-2-2V4q0-2 2-2M11 19h2',
      tablet:'M6 2h12q2 0 2 2v16q0 2-2 2H6q-2 0-2-2V4q0-2 2-2M11 19h2',
      desktop:'M2 4h20v13H2zM12 17v4m-5 0h10',
      '':'M12 2 2 8l10 6 10-6zM2 12l10 6 10-6M2 16l10 6 10-6'
    };
    function icon(k){
      if(k==='compare')return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none"><rect x="1.5" y="4" width="9" height="16" rx="2.5" fill="#fffaf4" stroke="#88796c" stroke-width="1.4"/><rect x="13" y="3.3" width="10" height="17.4" rx="3" fill="#36343b"/><path d="M4.5 9h3m-3 3h2" stroke="#b94d2f" stroke-width="1.5" stroke-linecap="round"/><path d="M16.5 9h3m-3 3h2" stroke="#ffceb2" stroke-width="1.5" stroke-linecap="round"/></svg>';
      if(Object.hasOwn(paths,k))return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[k]+'"/></svg>';
      const [,bg,,ink,accent]=themes[k];
      const tokens=k==='brand'?project()?.tokens:null;
      const color=(key,fallback)=>/^#[0-9a-f]{6}$/i.test(tokens?.[key])?tokens[key]:fallback;
      return '<svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="'+color('background',bg)+'"/><path d="M4.22 19.78 19.78 4.22A11 11 0 0 1 4.22 19.78" fill="'+color('ink',ink)+'"/><circle cx="12" cy="12" r="11" fill="none" stroke="#0002"/><circle cx="12" cy="12" r="4.6" stroke="white" fill="'+color('accent',accent)+'"/></svg>';
    }
    function sync(){
      const opt=select.selectedOptions[0]||select.options[0];
      trigger.hidden=select.hiddenByMode||false;
      trigger.title=label+' · '+opt.text;
      trigger.setAttribute('aria-label',label+', '+opt.text);
      trigger.innerHTML=icon(opt.value)+'<span></span>';
      trigger.lastChild.textContent=opt.text;
    }
    select.refreshPicker=sync;sync();
    trigger.popoverTargetElement=menu;
    menu.onbeforetoggle=e=>{
      if(e.newState!=='open')return;
      menu.replaceChildren();
      for(const opt of select.options){
        const row=document.createElement('button');
        row.type='button';
        const action=opt.value==='compare';
        row.setAttribute('role',action?'menuitem':'menuitemradio');
        if(!action)row.setAttribute('aria-checked',String(opt.selected));
        row.innerHTML=icon(opt.value);row.append(opt.text);
        const info=document.createElement('small');
        info.textContent=size?.(opt.value)||'';row.append(info);
        row.onclick=()=>{
          menu.hidePopover();trigger.focus({preventScroll:true});
          select.value=opt.value;select.dispatchEvent(new Event('change',{bubbles:true}));sync();
        };
        menu.append(row);
      }
      const r=trigger.getBoundingClientRect();
      menu.style.left=Math.max(4,Math.min(innerWidth-230,r.left))+'px';
      menu.style.top=r.bottom+5+'px';
      menu.style.maxHeight=Math.max(60,innerHeight-r.bottom-12)+'px';
    };
    menu.ontoggle=()=>{
      const open=menu.matches(':popover-open');
      trigger.setAttribute('aria-expanded',String(open));
      if(open)menu.querySelector('[aria-checked=true]')?.focus();
    };
    menu.onkeydown=e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();menu.hidePopover();trigger.focus();return}
      if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
      e.preventDefault();e.stopPropagation();
      const rows=[...menu.children],i=rows.indexOf(document.activeElement);
      rows[e.key==='Home'?0:e.key==='End'?rows.length-1:(i+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length].focus();
    };
  }
  window.studioThemes={
    enhancePicker,
    entries:Object.entries(themes).map(([k,v])=>[k,v[0]]),
    apply(node,name,project,content){
      if(Object.hasOwn(themes,name)&&!isImage(content))applyTheme(node,name,project.tokens||{});
    }
  };
  window.studioReview = function(project, preview, options={}) {
    const items = project.artifacts.flatMap(a=>a.versions.map((v,i)=>({a,v,i})));
    if (!items.length) return;
    const key='studio:review:2:'+(project.viewScope||'local')+':'+project.id;
    let state={mode:'side',split:50,zoom:1,x:0,y:0,device:'auto',theme:'light',compareThemes:['light','green','black']};
    try { Object.assign(state,JSON.parse(localStorage.getItem(key))) } catch {}
    function remember(){try{localStorage.setItem(key,JSON.stringify(state))}catch{}}
    const names=Object.keys(themes);
    if(!names.includes(state.theme))state.theme='light';
    const chosen=names.filter(k=>Array.isArray(state.compareThemes)&&state.compareThemes.includes(k));
    state.compareThemes=chosen.length>=2?chosen:['light','black'];
    if(project.comparison&&['themes','diff'].includes(state.mode))state.mode='side';
    if(!['side','wipe','themes','diff'].includes(state.mode))state.mode='side';
    const get=id=>items.find(it=>it.v.id===Number(id));
    const last=a=>items.filter(it=>it.a===a).at(-1);
    const requested=project.comparison;
    const focus=project.artifacts.find(a=>a.id===options.artifact);
    let b=get(requested?.right||options.right)|| (focus&&last(focus)) || get(state.right) || items.at(-1);
    let a=get(requested?.left||options.left)||(!focus&&get(state.left))||
      items.filter(it=>it.a===b.a&&it!==b&&it.v.status==='approved').at(-1)||
      items.filter(it=>it.a===b.a&&it!==b).at(-1)||items.find(it=>it!==b)||b;
    if(['themes','wipe','side'].includes(options.mode))state.mode=options.mode;
    let proto=options.proto||(items.length===1&&state.mode!=='themes'), linking=false, drag=null;
    const dialog=document.createElement('dialog');
    dialog.className='rv';dialog.setAttribute('aria-label','Review screens');
    const inlineRoot=document.getElementById('studio-stage');
    const board=inlineRoot?.querySelector('#board');
    (inlineRoot||document.body).append(dialog);
    if(board){
      board.inert=true;
      board.style.visibility='hidden';
      dialog.onkeydown=e=>{if(e.key==='Escape')dialog.close()};
    }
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
    bar.className+=' rv-top';
    const title=el(bar,'strong','rv-name');
    const modes=[['play','▷ Prototype'],['side','Side by side'],['wipe','Before / after'],['themes','Themes'],['diff','Difference']];
    const modePicker=select(bar,'View mode',modes,'play',setMode);
    modePicker.className='rv-mode';
    modePicker.hidden=true;
    const switcher=el(bar,'div','rv-modes');
    switcher.setAttribute('role','group');switcher.setAttribute('aria-label','View mode');
    // Lucide 0.468.0, ISC/MIT. See THIRD_PARTY_NOTICES.txt.
    const icons={
      play:'<polygon points="6 3 20 12 6 21 6 3" />',
      side:'<path d="M2 3v18" /> <rect width="12" height="18" x="6" y="3" rx="2" /> <path d="M22 3v18" />',
      wipe:'<path d="M8 19H5c-1 0-2-1-2-2V7c0-1 1-2 2-2h3" /> <path d="M16 5h3c1 0 2 1 2 2v10c0 1-1 2-2 2h-3" /> <line x1="12" x2="12" y1="4" y2="20" />',
      themes:'<path d="M11 17a4 4 0 0 1-8 0V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2Z" /> <path d="M16.7 13H19a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H7" /> <path d="M 7 17h.01" /> <path d="m11 8 2.3-2.3a2.4 2.4 0 0 1 3.404.004L18.6 7.6a2.4 2.4 0 0 1 .026 3.434L9.9 19.8" />',
      diff:'<circle cx="9" cy="9" r="7" /> <circle cx="15" cy="15" r="7" />',
      swap:'<path d="M8 3 4 7l4 4" /> <path d="M4 7h16" /> <path d="m16 21 4-4-4-4" /> <path d="M20 17H4" />',
      close:'<path d="M18 6 6 18" /> <path d="m6 6 12 12" />',
      minus:'<path d="M5 12h14" />',
      plus:'<path d="M5 12h14" /> <path d="M12 5v14" />'
    };
    function glyph(btn,id,label){
      btn.title=label;btn.setAttribute('aria-label',label);
      const size=btn.parentNode===switcher?20:16;
      btn.innerHTML='<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[id]+'</svg>';
      return btn;
    }
    const modeButtons=modes.map(([id,text])=>{
      const btn=button(switcher,'',()=>setMode(id));
      return glyph(btn,id,text.replace('▷ ',''));
    });
    const tools=el(bar,'div','rv-tools');
    const devices={auto:null,phone:[390,844],tablet:[820,1180],desktop:[1440,900]};
    if(!Object.hasOwn(devices,state.device))state.device='auto';
    const device=select(tools,'Device',[['auto','Original'],['phone','Phone'],['tablet','Tablet'],['desktop','Desktop']],state.device,v=>{state.device=v;reset();draw()});
    const single=select(tools,'Theme',names.map(k=>[k,themes[k][0]]),state.theme,v=>{state.theme=v;draw()});
    enhancePicker(device,()=>project,k=>{
      const base=proto||state.mode==='themes'?b.a:a.a;
      return (devices[k]||[base.layout?.w||960,base.layout?.h||640]).join(' × ');
    });
    enhancePicker(single,()=>project);
    const magnify=el(tools,'div','rv-scale');
    glyph(button(tools,'',()=>dialog.close(),'rv-close'),'close','Close comparison');
    const picks=el(bar,'div','rv-versions');
    bar.insertBefore(picks,switcher);
    const groups=[...new Set(project.artifacts.map(f=>f.section?.name).filter(Boolean))];
    if(groups.length)select(picks,'Section',[['','All sections'],...groups.map(g=>[g,g])],'',name=>{
      const list=variants().filter(([id])=>!name||get(id).a.section?.name===name);
      for(const n of [left,right]){
        n.replaceChildren(...list.map(([id,text])=>new Option(text,id)));
      }
      a=get(list[0][0]);b=get(list.at(-1)[0]);draw();
    });
    const labels={draft:'Draft',review:'In review',approved:'Approved',implemented:'Implemented'};
    const variants=()=>items.map(({a,v,i})=>[v.id,(a.section?a.section.name+' / ':'')+a.title+' · '+(requested?'#'+v.id:'v'+(i+1))+' · '+(labels[v.status]||labels.draft)]);
    const left=select(picks,'Left',variants(),a.v.id,v=>{a=get(v);draw()});
    left.className='rv-pick';
    const swap=glyph(button(picks,'',()=>{[a,b]=[b,a];draw()}),'swap','Swap frames');
    const right=select(picks,'Right',variants(),b.v.id,v=>{b=get(v);draw()});
    right.className='rv-pick';
    const palette=el(dialog,'div','rv-row');palette.className='rv-row rv-palette';
    const choices=names.map(k=>button(palette,themes[k][0],()=>{
      const next=names.filter(n=>n===k?!state.compareThemes.includes(n):state.compareThemes.includes(n));
      if(next.length<2){counter.textContent='Keep at least two themes';return}
      state.compareThemes=next;draw();
    }));
    const counter=el(palette,'span','rv-count');
    counter.setAttribute('role','status');
    palette.setAttribute('role','group');palette.setAttribute('aria-label','Themes to compare');
    const stage=el(dialog,'div','rv-stage');
    const controls=el(dialog,'div','rv-row');
    glyph(button(magnify,'',()=>scale(.8)),'minus','Zoom out');
    const pct=button(magnify,'100%',()=>{reset();position()});
    glyph(button(magnify,'',()=>scale(1.25)),'plus','Zoom in');
    pct.title='Fit to view';
    const hint=el(controls,'span');
    const panel=el(dialog,'div','rv-side');panel.hidden=true;
    if(options.action)button(controls,'Frame settings',()=>{panel.hidden=!panel.hidden;settings()});
    let sheets=[],divider,frame=null,stageWidth=0;
    function setMode(mode){
      proto=mode==='play';if(!proto)state.mode=mode;linking=false;draw();
    }
    function reset(){zoom.cancel();Object.assign(state,{x:0,y:0,zoom:1})}
    function scale(d){zoom.cancel();state.zoom=Math.min(12,Math.max(.25,state.zoom*d));position()}
    function position(){
      const w=stage.clientWidth,h=stage.clientHeight;
      if(!w||!h)return;
      const paneWidth=divider?w:(w-2*(sheets.length-1))/sheets.length;
      const base=proto||state.mode==='themes'?b.a:a.a;
      const [width,height]=devices[state.device]||[base.layout?.w||960,base.layout?.h||640];
      const factor=Math.min(Math.max(1,paneWidth-24)/width,Math.max(1,h-32)/height)*state.zoom;
      for(const {sheet,pane} of sheets){
        sheet.style.width=width+'px';sheet.style.height=height+'px';
        sheet.style.transform='translate('+(paneWidth/2-(.5+state.x)*width*factor)+'px,'+(h/2-(.5+state.y)*height*factor)+'px) scale('+factor+')';
      }
      stageWidth=w;
      if(divider)paintSplit();
      pct.textContent=Math.round(state.zoom*100)+'%';
      if(!drag&&!zoom.active)remember();
    }
    function paintSplit(){
      const x=stageWidth*state.split/100;
      sheets[1].pane.style.clipPath='inset(0 0 0 '+x+'px)';
      divider.style.transform='translate3d('+(x-15)+'px,0,0)';
      divider.setAttribute('aria-valuenow',Math.round(state.split));
    }
    function paintDrag(){
      frame=null;
      if(drag?.slider)paintSplit();else position();
    }
    function finishDrag(){
      if(!drag)return;
      if(frame!==null){cancelAnimationFrame(frame);paintDrag()}
      drag=null;remember();
    }
    function split(n){
      state.split=Math.max(0,Math.min(100,n));
      if(!drag){paintSplit();remember()}
    }
    const pixels=item=>item.v.content?.match(/<img[^>]+src=["'](data:image\/(?:png|webp|jpeg);base64,[a-z0-9+/=]+)["']/i)?.[1];
    async function difference(sheet){
      try{
        const [l,r]=await Promise.all([a,b].map(async it=>{
          const img=new Image();img.src=pixels(it);await img.decode();return img;
        }));
        if(!sheet.isConnected)return;
        if(l.width!==r.width||l.height!==r.height)throw Error('Images must have identical dimensions');
        if(l.width*l.height>12000000)throw Error('Comparison limit — 12 MP');
        const c=el(sheet,'canvas');c.width=l.width;c.height=l.height;
        c.style.cssText='width:100%;height:100%;object-fit:contain';
        const ctx=c.getContext('2d',{willReadFrequently:true});
        const read=img=>{
          ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(img,0,0);
          return ctx.getImageData(0,0,c.width,c.height);
        };
        const before=read(l).data,after=read(r),d=after.data;
        let count=0;
        for(let i=0;i<d.length;i+=4){
          if(before[i]!==d[i]||before[i+1]!==d[i+1]||before[i+2]!==d[i+2]||before[i+3]!==d[i+3]){
            count++;d[i]=245;d[i+1]=39;d[i+2]=92;d[i+3]=255;
          }else d[i+3]*=.28;
        }
        ctx.putImageData(after,0,0);
        hint.textContent='Changed '+(100*count/(c.width*c.height)).toFixed(2)+'% of pixels';
      }catch(e){if(sheet.isConnected)hint.textContent=e.message}
    }
    function draw(){
      finishDrag();stage.replaceChildren();sheets=[];divider=null;
      const diffHidden=!(pixels(a)&&pixels(b));
      const diffOption=modePicker.options?.[4];
      if(diffOption)diffOption.hidden=diffOption.disabled=diffHidden;
      if(diffHidden&&state.mode==='diff')state.mode='side';
      const delta=!proto&&state.mode==='diff';
      modePicker.value=proto?'play':state.mode;
      title.textContent=b.a.title;
      title.title=b.a.title+' · v'+(b.i+1)+' · '+(labels[b.v.status]||labels.draft);
      modeButtons.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(modes[i][0]===modePicker.value)));
      modeButtons[4].hidden=diffHidden;
      right.setAttribute('aria-label',proto||state.mode==='themes'?'Frame and version':'Right');
      right.title=title.title;
      device.refreshPicker?.();
      const multi=!proto&&state.mode==='themes';
      single.hiddenByMode=multi||delta;
      if(single.refreshPicker)single.refreshPicker();else single.hidden=single.hiddenByMode;
      left.hidden=swap.hidden=multi||proto;
      palette.hidden=!multi;
      counter.textContent='';
      choices.forEach((btn,i)=>{
        const k=names[i], [,bg,,ink,accent]=themes[k];
        const swatch=(field,fallback)=>k==='brand'&&/^#[a-f0-9]{6}$/i.test(project.tokens?.[field])?project.tokens[field]:fallback;
        btn.style.cssText='--bg-chip:'+swatch('background',bg)+';--ink-chip:'+swatch('ink',ink)+';--accent-chip:'+swatch('accent',accent);
        const active=state.compareThemes.includes(names[i]);
        btn.setAttribute('aria-pressed',String(active));
        btn.title=active?'Remove '+themes[k][0]:'Add '+themes[k][0];
      });
      left.value=a.v.id;right.value=b.v.id;
      if(!proto){state.left=a.v.id;state.right=b.v.id;}
      stage.dataset.dark=state.theme==='dark';
      hint.textContent='';
      const panes=delta?[]:multi?state.compareThemes.map(name=>[b,name]):(proto?[b]:[a,b]).map(item=>[item,state.theme]);
      if(delta){
        const pane=el(stage,'div','rv-pane'),sheet=el(pane,'div','rv-sheet');
        sheets.push({pane,sheet});difference(sheet);
      }
      for(const [item,name] of panes){
        const pane=el(stage,'div','rv-pane');
        const sheet=el(pane,'div','rv-sheet');
        const node=preview({...item.a,versions:[item.v]});
        if(node.srcdoc)node.srcdoc+='<style>*{-webkit-user-select:none!important;user-select:none!important}input,textarea,[contenteditable=true]{-webkit-user-select:text!important;user-select:text!important}img,a{-webkit-user-drag:none}</style>';
        if(isImage(item.v.content)){
          hint.textContent='Images keep their original colors. Themes require HTML.';
        }else applyTheme(node,name,project.tokens||{});
        if(multi)el(pane,'span','rv-label',themes[name][0]);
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
        sheets[1].pane.style.cssText='position:absolute;inset:0;will-change:clip-path';
        divider=el(stage,'div','rv-slider');divider.tabIndex=0;
        divider.setAttribute('role','slider');divider.setAttribute('aria-label','Comparison divider');
        divider.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();split(state.split+(e.key==='ArrowRight'?2:-2))}};
      }
      position();if(!panel.hidden)settings();
    }
    const zoom=window.StudioCanvas.wheelAnimator(()=>state.zoom,z=>{state.zoom=z;position()},.25,12);
    stage.ondragstart=stage.onselectstart=e=>e.preventDefault();
    stage.onwheel=e=>{
      e.preventDefault();
      const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?800:1);
      if(delta)zoom.push(Math.max(-.45,Math.min(.45,-delta*.002)),e.ctrlKey||Math.abs(delta)<32);
    };
    stage.onpointerdown=e=>{
      if(drag||e.target.closest('button'))return;
      if(zoom.active){zoom.cancel();remember()}
      e.preventDefault();
      if(e.target===divider&&divider){
        divider.focus?.({preventScroll:true});
        const bounds=stage.getBoundingClientRect();
        drag={id:e.pointerId,slider:true,x:e.clientX,start:state.split,w:bounds.width};
        stage.setPointerCapture(e.pointerId);
        return;
      }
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
      if(frame===null)frame=requestAnimationFrame(paintDrag);
      if(drag.slider)return split(drag.start+100*(e.clientX-drag.x)/drag.w);
      state.x=drag.cx-(e.clientX-drag.x)/drag.w;state.y=drag.cy-(e.clientY-drag.y)/drag.h;
    };
    stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=e=>{
      if(drag?.id===e.pointerId)finishDrag();
    };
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
      const tokens={...project.tokens};
      const design=el(panel,'div','rv-row');
      el(design,'strong','','Custom theme');
      for(const [i,key] of ['background','surface','ink','accent'].entries()){
        const label=el(design,'label','',['Background','Surface','Text','Accent'][i]);
        const color=input(label,key);color.type='color';color.value=tokens[key]||themes.brand[i+1];
        color.oninput=()=>tokens[key]=color.value;
      }
      button(design,'Apply to project',()=>action('design',{tokens},()=>{
        project.tokens=tokens;state.theme=single.value='brand';
        if(!state.compareThemes.includes('brand'))state.compareThemes.push('brand');
      }));
      const section=input(row,'Section name',frame.section?.name);
      button(row,'Assign section',()=>action('create_section',{name:section.value,artifacts:[frame.id]},s=>frame.section=s));
      const src=el(panel,'div','rv-row');
      const widget=input(src,'Widget path',frame.source?.widget);
      const test=input(src,'Test path',frame.source?.test);
      const commit=input(src,'Commit',frame.source?.revision);
      button(src,'Save reference',()=>action('source',{artifact:frame.id,widget:widget.value,test:test.value,commit:commit.value},()=>frame.source={widget:widget.value,test:test.value,revision:commit.value}));
      const dest=project.artifacts.filter(it=>it!==frame);
      if(!dest.length)return;
      const links=el(panel,'div','rv-row');
      const target=select(links,'Destination',dest.map(it=>[it.id,it.title]),dest[0].id,()=>{});
      const label=input(links,'Action name');
      button(links,'Set hotspot',()=>{
        linking={artifact:frame.id,target:Number(target.value),label:label.value||'Go to'};
        proto=true;panel.hidden=true;draw();hint.textContent='Click an element on the screen';
      });
      for(const link of project.links||[])if(link.source===frame.id)
        button(links,link.label+' ×',()=>action('disconnect',{link:link.id},()=>project.links=project.links.filter(it=>it!==link)));
    }
    const resize=new ResizeObserver(position);resize.observe(stage);
    if(inlineRoot)resize.observe(inlineRoot);
    dialog.onclose=()=>{
      if(zoom.active){zoom.cancel();remember()}
      finishDrag();resize.disconnect();dialog.remove();
      if(board){board.inert=false;board.style.visibility='';if(navigator.userActivation?.isActive)board.querySelector('.sc-viewport')?.focus({preventScroll:true})}
    };
    if(board)dialog.show();else dialog.showModal();
    draw();if(!board||navigator.userActivation?.isActive)dialog.focus?.({preventScroll:true});
  };
})();
