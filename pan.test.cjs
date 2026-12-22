const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(__dirname + '/studio/static/canvas.js', 'utf8');
const code = source.slice(source.indexOf('    var panFrame='), source.indexOf('    function updateFrameTinyStates'));
const ctx = {
  view:{x:0,y:0,zoom:1}, interaction:{originX:0,originY:0},
  grid:{style:{}},world:{style:{}},viewTimer:null,clearTimeout,
  clamp:(v,min,max)=>Math.max(min, Math.min(max,v)),
  persistCurrentView(){ saves++ },
  requestAnimationFrame(fn){ assert.equal(next,null); next=fn; return 1 },
  cancelAnimationFrame(){ next=null }
};
let next=null,saves=0;
vm.runInNewContext(code,ctx);
function step(time) {
  const fn=next; next=null; if(fn)fn(time);
  return parseFloat(ctx.world.style.transform.split('(')[1]);
}
function move(x,time,pointerType='mouse'){
  ctx.view.x=x;
  ctx.schedulePan({timeStamp:time,pointerType});
}
const frame=1000/120;
let previous=0;
for(let i=0;i<120;i++){
  if(i%2===0)move((i+2)*2,i*frame);
  const x=step(i*frame);
  if(i>0)assert.ok(Math.abs(x-previous-2)<1e-6);
  previous=x;
}
assert.equal(saves,0);
move(210,1000);
assert.ok(step(1001)<=240);
ctx.flushPan();
assert.equal(step(1002),210);
assert.equal(next,null);
assert.equal(saves,1);
move(315,1200,'touch');
assert.equal(step(1202),315);
ctx.flushPan();
assert.equal(saves,2);
move(400,1300);
move(420,1300);
assert.equal(step(1400),420);
assert.equal(next,null);
ctx.flushPan();
assert.equal(saves,3);
console.log('Pan timing and release OK');
// Irregular mouse reports at constant speed should reduce uneven frame steps.
ctx.interaction.originX=420;
const raw=[], displayed=[];
let report=2000, index=0;
for(let i=0;i<240;i++){
  const now=2000+i*frame;
  while(report<=now){
    move(420+(report-2000)*.6,report);
    report+=[8,17,12,16,10][index++%5];
  }
  raw.push(ctx.view.x);
  displayed.push(step(now));
}
function error(xs){
  return Math.sqrt(xs.slice(10).reduce((sum,x,i)=>sum+(x-xs[i+9]-5)**2,0)/(xs.length-10));
}
assert.ok(error(displayed)<error(raw)*.5);
console.log('Uneven input RMS step error (px)',error(raw).toFixed(2),error(displayed).toFixed(2));
