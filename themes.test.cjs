const assert=require('node:assert/strict');
class Element {
  constructor(tagName){Object.assign(this,{tagName,style:{},children:[],dataset:{},clientWidth:1200,clientHeight:800})}
  append(child){this.children.push(child)}
  insertBefore(child,before){
    this.children=this.children.filter(c=>c!==child);
    this.children.splice(this.children.indexOf(before),0,child);
  }
  add(child){this.append(child)}
  replaceChildren(...children){this.children=children}
  setAttribute(name,value){this[name]=value}
  showModal(){}
  remove(){}
  close(){this.onclose()}
  all(){return [this,...this.children.flatMap(n=>n.all())]}
}
global.window=global;
global.document={body:new Element('body'),head:new Element('head'),createElement:t=>new Element(t),getElementById:()=>null};
global.Option=Element;
global.ResizeObserver=class{observe(){}disconnect(){}};
const storage=new Map();
global.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
require('./studio/static/canvas.js');
require('./studio/static/review.js');
const project={id:81,artifacts:[{id:2,title:'Test',versions:[{id:9,content:'<main>Demo</main>'}]}]};
const preview=a=>Object.assign(new Element('IFRAME'),{srcdoc:a.versions[0].content});
const open=opts=>studioReview(project,preview,opts);
const dialog=()=>document.body.children.at(-1);
const find=fn=>dialog().all().filter(fn);
const sheets=()=>find(n=>n.className==='rv-sheet');
const click=text=>find(n=>n.textContent===text)[0].onclick();
open({mode:'themes'});
assert.equal(sheets().length,3);
for(const [i,name] of ['light','green','black'].entries()){
  const doc=sheets()[i].children[0].srcdoc;
  assert.ok(doc.includes('dataset.theme="'+name+'"')&&doc.endsWith('</script>'));
}
click('Green');find(n=>n.title==='Zoom in')[0].onclick();
assert.equal(sheets().length,2);
assert.equal(new Set(sheets().map(n=>n.style.transform)).size,1);
const transform=sheets()[0].style.transform;
dialog().close();open();
assert.equal(sheets().length,2);
assert.equal(sheets()[0].style.transform,transform);
assert.equal(project.artifacts.length,1);
assert.equal(project.artifacts[0].versions.length,1);
const mode=find(n=>n.className==='rv-mode')[0];
const modes=find(n=>n.className==='rv-modes')[0].children;
assert.equal(modes[3]['aria-pressed'],'true');
assert.equal(modes[4].hidden,true);
assert.equal(find(n=>n.className==='rv-versions')[0].children[0].hidden,true);
modes[2].onclick();
assert.equal(modes[2]['aria-pressed'],'true');
assert.equal(find(n=>n.role==='slider').length,1);
const stage=find(n=>n.className==='rv-stage')[0],slider=find(n=>n.role==='slider')[0];
let paints=0,reads=0,queued,writes=0;
global.requestAnimationFrame=fn=>{paints++;queued=fn;return paints};
global.cancelAnimationFrame=()=>{queued=null};
const put=localStorage.setItem;
localStorage.setItem=(k,v)=>{writes++;put(k,v)};
stage.getBoundingClientRect=()=>{reads++;return {width:1200}};
stage.setPointerCapture=()=>{};
slider.closest=()=>null;
let prevented=0;
const preventDefault=()=>prevented++;
stage.onselectstart({preventDefault});
stage.ondragstart({preventDefault});
stage.onpointerdown({target:slider,pointerId:1,clientX:600,preventDefault});
assert.equal(prevented,3);
for(let i=1;i<=300;i++)stage.onpointermove({pointerId:1,clientX:600+i});
assert.deepEqual([paints,reads,writes],[1,1,0]);
queued();assert.equal(slider['aria-valuenow'],75);
stage.onpointermove({pointerId:1,clientX:960});stage.onpointerup({pointerId:1});
assert.equal(slider['aria-valuenow'],80);assert.equal(writes,1);
assert.equal(JSON.parse([...storage.values()][0]).split,80);
for(let i=0;i<100;i++)stage.onwheel({deltaY:-1,preventDefault});
assert.equal(writes,1);
queued(performance.now()+100);assert.equal(writes,2);
mode.value='play';mode.onchange();assert.equal(sheets().length,1);
const shot=preview(project.artifacts[0]);
studioThemes.apply(shot,'black',project,'<img src="data:image/png;base64,abc">');
assert.equal(shot.srcdoc,'<main>Demo</main>');
console.log('Theme comparison OK');

let value=1;
const wheel=StudioCanvas.wheelAnimator(()=>value,z=>{value=z},.25,4);
wheel.push(Math.log(1.2),false);
wheel.push(Math.log(1.2),false);
const start=performance.now();
for(let i=1;i<=12;i++){
  const before=value;
  queued(start+i*1000/120);
  assert.ok(value>before&&value<1.44);
}
queued(start+120);
assert.equal(value,1.44);
assert.equal(wheel.active,false);
wheel.push(.2,false);
queued(performance.now()+16);
const turning=value;
wheel.push(-.03,true);
queued(performance.now()+32);
assert.ok(value<turning);
wheel.cancel();
assert.equal(queued,null);
global.matchMedia=()=>({matches:true});
wheel.push(10,false);
queued(performance.now());
assert.equal(value,4);
assert.equal(wheel.active,false);
console.log('Smooth wheel, reversal and reduced motion OK');
