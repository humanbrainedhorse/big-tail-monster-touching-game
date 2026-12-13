'use strict';
const screenCanvas=$('play'),bg=$('meadow'),c=screenCanvas.getContext('2d');
const smallMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
let W,H,dpr,scale,ox,oy,mobile,night=false,mode='pet',time=0,previous=0;
let speechUntil=9,lastContact=-10,nap=0,cuddle=0,wiggle=0,guest=0,belly=0,pat=0;
let springs={},handX=0,handY=0,lookTime=-10,blink=3.6;
const pointers=new Map(),wisps=[],sparks=[],meals=[];
const m={headX:350,headY:267,soft:0,missing:0,fluff:0,roundEyes:0};
let comfort=0,keyPetUntil=0;
let playStarted=null,lastPlay=-Infinity,roundEyesUntil=0;
const notes=[
 ['再五分钟','在脑袋上慢慢顺毛。','他说再摸五分钟就好。两小时过去了，他还没开始计时。'],
 ['尾巴先答应了','揉揉三角耳朵。','问他高不高兴，他还在想。身后的尾巴已经摇倒了十七棵树。'],
 ['神尾腹部琴','试着轻点肚皮的不同位置。','高音区在右边。低音区在左边。按久了，整架琴会笑成一滩。'],
 ['抗挠痒能力极差','在身上快速来回搓搓。','四条腿一起缩起来了。我数到三就停。他说，从负一百开始数吧。'],
 ['平手邸','给大尾巴多梳几下。','尾巴里住着一位远古邪神。每月房租是一颗漂亮的小石头。我交过了。'],
 ['祖传的哄睡办法','轻轻按住尾巴末端，或在那里慢慢画小圈，看看它会不会打哈欠。','神尾妈妈刚示范了一遍，父子俩就都睡着了。建议谨慎使用。'],
 ['一口的大小','请他吃布丁。','他坚持把最后一口留给我。可惜神尾怪吃布丁，只有一口。'],
 ['抱个满怀','两根手指一起贴住他，或按住肚皮不动。','被抱住时，两只耳朵都会变得特别软。这项实验，我打算每天重复。'],
 ['猛兽的眼神','顺着毛慢慢揉一会儿，再停下来看看他。','他压低脑袋，眯起眼睛，问我怕不怕。我把手拿开。他悄悄把脑袋往前送了送。']
];
function recall(key,def){
  try{return JSON.parse(localStorage.getItem('rua.'+key))??def}catch{return def}
}
function remember(key,v){try{localStorage.setItem('rua.'+key,JSON.stringify(v))}catch{}}
const seen=new Set(recall('notes',[]));
function discover(i){
  if(seen.has(i))return;
  seen.add(i);remember('notes',[...seen]);$('book').classList.add('fresh');
}
function alignSpeech(){
  const label=$('talk').firstElementChild;
  if(!label.textContent)return;
  // 按字形边缘对齐，扣除全角标点自带的空白和末字后的字距。
  const style=getComputedStyle(label);
  c.save();
  c.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
  const metrics=c.measureText(label.textContent);
  c.restore();
  label.style.marginLeft=metrics.actualBoundingBoxLeft+'px';
  label.style.marginRight=(metrics.actualBoundingBoxRight-metrics.width-parseFloat(style.letterSpacing))+'px';
}
function say(text,seconds=2.7){
  $('talk').firstElementChild.textContent=text;
  alignSpeech();
  $('talk').classList.remove('hide');speechUntil=time+seconds;
}
function landscape(){
  const b=bg.getContext('2d');b.setTransform(dpr,0,0,dpr,0,0);meadow(b,W,H,night);
  b.save();b.translate(ox,oy);b.scale(scale,scale);
  spot(b,362,564,323,67,night?'#0c173bbb':'#34344548');
  spot(b,362,583,226,36,night?'#2330389c':'#26263566');
  for(let x of [235,487])spot(b,x,591,86,15,night?'#21311b9e':'#26263570');b.restore();
}
function resize(){
  W=innerWidth;H=innerHeight;
  dpr=min(devicePixelRatio||1,2,2160/max(W,H));
  for(let el of [screenCanvas,bg]){el.width=W*dpr;el.height=H*dpr}
  mobile=W/H<.89;
  const bottom=document.querySelector('nav').getBoundingClientRect().top;
  const floor=min(bottom-max(8,H*.035),H*(mobile?.71:.816));
  scale=min((floor-H*(H<540?.025:.037))/727,W/828);
  ox=W/2-scale*362;oy=floor-600*scale;
  const talk=$('talk');
  alignSpeech();
  talk.style.left=(mobile?W*.31:max(113,ox+62*scale))+'px';
  talk.style.top=(mobile?max(H*.19,oy-188*scale):max(H*.14,oy-17*scale))+'px';
  poseTail([],0);
  landscape();
}
function spring(name,target,dt,k=124,d=17){
  const p=springs[name]??={x:0,v:0};
  p.v+=((target-p.x)*k-d*p.v)*dt;p.x+=p.v*dt;return p.x;
}
function tapSpring(name,v){(springs[name]??={x:0,v:0}).v+=v}
function inside(path,x,y){
  return hit.isPointInPath(pelt[path].path,x,y);
}
const hit=sheet(1,1).getContext('2d');
function part(x,y,local=tailLocal(x,y),rubbingCrown=false){
  const dx=x-m.headX,dy=y-m.headY,cs=cos(m.tilt),sn=sin(m.tilt);
  const squish=m.squish||0;
  const a=(dx*cs+dy*sn)/(1+.028*squish),b=(dy*cs-dx*sn)/(1-.08*squish);
  // The visible crown extends beyond the skin. Leave room for the head
  // to dip and lean under a finger before handing the stroke to an ear or tail.
  if(mode==='pet'&&abs(a)<(rubbingCrown?100:82)&&b<(rubbingCrown?-46:-62)&&
     inside('head',a,b+(rubbingCrown?46:21)))return 'crown';
  if(b< -73&&b> -208&&abs(a)>64&&abs(a)<191&&abs(abs(a)-136)<(b+210)*.46+25)return 'ear';
  if(inside('head',a,b))return b>2&&abs(a)<54&&b<82?'nose':'head';
  if(y>466&&hypot((abs(x-364)-124)*.95,y-530)<69)return 'paw';
  if(y>339&&hypot(abs(x-363)-148,y-411)<58){
    const {x0,y0,w,h,coverage}=pelt.head;
    const i=Math.floor(a-x0),j=Math.floor(b-y0);
    if(i>=0&&i<w&&j>=0&&j<h&&coverage[(j*w+i)*4+3]>=128)return 'head';
    return 'paw';
  }
  if(inside('body',x-363,y-435))return 'belly';
  const {u,v}=local;
  const zone=v<tailBase-tailLength*.5?'tip':'tail';
  if(plume)return touchesPlume(x,y) ? zone : '';
  hit.lineWidth=24;
  if(inside('tail',u,v)||hit.isPointInStroke(pelt.tail.path,u,v))return zone;
  return '';
}
let sound=recall('sound',true),audio,master,hum,air,noise,brush;
let lastPat=-1;
function enableSound(){
  if(!sound)return;
  try{
    if(!audio){
      audio=new AudioContext();master=audio.createGain();master.gain.value=.6;master.connect(audio.destination);
      noise=audio.createBuffer(1,audio.sampleRate*3,audio.sampleRate);
      const a=noise.getChannelData(0);
      for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
      const src=audio.createBufferSource();
      src.buffer=noise;src.loop=true;src.start();
      // 同一段底噪分成低沉的呼吸和随手势变化的毛发摩擦声。
      const breath=audio.createBiquadFilter();
      breath.frequency.value=185;breath.Q.value=5;
      hum=audio.createGain();hum.gain.value=0;
      src.connect(breath).connect(hum).connect(master);
      brush=audio.createBiquadFilter();brush.frequency.value=870;
      air=audio.createGain();air.gain.value=0;
      src.connect(brush).connect(air).connect(master);
    }
    if(audio.state==='suspended')audio.resume().catch(()=>{});
  }catch{sound=false;$('sound').setAttribute('aria-pressed','false')}
}
function tone(f,end,vol=.14,duration=.24,delay=0){
  if(!audio||!sound)return;
  const osc=audio.createOscillator(),amp=audio.createGain(),t=audio.currentTime+delay;
  osc.frequency.setValueAtTime(f,t);osc.frequency.exponentialRampToValueAtTime(end,t+duration*.78);
  amp.gain.setValueAtTime(0,t);amp.gain.linearRampToValueAtTime(vol,t+.024);
  amp.gain.exponentialRampToValueAtTime(.0001,t+duration);
  osc.connect(amp).connect(master);osc.start(t);osc.stop(t+duration);
}
function patSound(zone,x){
  if(!sound||!noise)return;
  const t=audio.currentTime;
  if(t-lastPat<.12&&zone!=='belly')return;
  lastPat=t;
  const nose=zone==='nose',belly=zone==='belly';
  const duration=nose||belly?.26:.4;
  const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),amp=audio.createGain();
  src.buffer=noise;
  filter.frequency.value=(nose?360:zone==='ear'?780:zone==='paw'||belly?430:620)*(.92+Math.random()*.16);
  filter.Q.value=-3;
  amp.gain.setValueAtTime(0,t);
  amp.gain.linearRampToValueAtTime(.11,t+duration*.18);
  amp.gain.exponentialRampToValueAtTime(.0001,t+duration);
  src.connect(filter).connect(amp).connect(master);
  src.start(t,Math.random()*2,duration);
  if(!belly)return;
  // 腹部琴保留五个音区，模拟软鼓面受拍后迅速衰减的共振。
  const f=[220,262,330,392,440][clamp(Math.floor((x-223)/56),0,4)];
  for(const ratio of [1,1.59]){
    const wave=audio.createOscillator(),gain=audio.createGain();
    wave.frequency.value=f*ratio;
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(ratio===1?.024:.005,t+.028);
    gain.gain.exponentialRampToValueAtTime(.0001,t+.38/ratio);
    wave.connect(gain).connect(master);wave.start(t);wave.stop(t+.38);
  }
}
function puff(x,y,n=1,kind='heart'){
  for(let i=0;i<n;i++)sparks.push({x:x+(Math.random()-.5)*56,y,vx:(Math.random()-.5)*108,r:9+Math.random()*11,age:-.09*i,kind:i%3===1?'shine':kind});
}
function toggleSleep(value,secret=false){
  night=value;nap=0;
  if(night){playStarted=null;roundEyesUntil=0;m.roundEyes=0}
  $('sleep').setAttribute('aria-pressed',night);
  $('sleep').setAttribute('aria-label',night?'叫醒':'哄睡');
  landscape();
  say(night?(secret?'我才没……困……':'呼……呼……'):'唔，天亮啦？',3);
  patSound('head');
}
function choose(tool){
  if(mode!==tool){
    nap=0;
    for(const p of pointers.values())p.tipStart=null;
  }
  mode=tool;
  for(let k of ['pet','comb'])$(k).setAttribute('aria-pressed',k===mode);
  say(mode==='comb'?'先梳大尾巴！':m.soft<.5?'……就一下。':'再摸五分钟嘛');
}
$('pet').onclick=()=>{enableSound();choose('pet')};
$('comb').onclick=()=>{enableSound();choose('comb')};
$('sleep').onclick=()=>{enableSound();toggleSleep(!night)};
$('feed').onclick=()=>{
  enableSound();if(night)toggleSleep(false);
  if(meals.length)return;
  updateRoundEyes(performance.now(),false,true);
  meals.push({age:0});say('布丁！');tone(520,750);
};
$('sound').setAttribute('aria-pressed',sound);
$('sound').onclick=()=>{
  sound=!sound;remember('sound',sound);$('sound').setAttribute('aria-pressed',sound);
  enableSound();if(master)master.gain.setTargetAtTime(sound?.6:0,audio.currentTime,.03);
  tone(480,640);
};
$('book').onclick=()=>{
  $('book').classList.remove('fresh');
  $('notes').innerHTML=notes.map(([title,tip,story],i)=>
    `<article class="${seen.has(i)?'found':''}"><b>${title}</b><span>${tip}</span>${seen.has(i)?'<div>'+story+'</div>':''}</article>`).join('');
  $('journal').showModal();$('journal').scrollTop=0;
};
$('photo').onclick=()=>{
  const pic=sheet(bg.width,bg.height),ctx=pic.getContext('2d');
  ctx.drawImage(bg,0,0);ctx.drawImage(screenCanvas,0,0);
  let u=min(W,H)*dpr/640;ctx.scale(u,u);
  ctx.font='bold 17px Microsoft YaHei, sans-serif';ctx.fillStyle='#fffef1';
  ctx.shadowColor='#244950b0';ctx.shadowBlur=5;
  const date=new Date().toLocaleDateString('zh-CN');
  ctx.fillText('非常好的一天   ·   '+date,24,pic.height/u-25);
  $('print').src=$('save').href=pic.toDataURL();$('album').showModal();tone(870,300,.1,.1);
};
for(const dialog of document.querySelectorAll('dialog')){
  dialog.querySelector('button').onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog&&!(e.clientX>dialog.offsetLeft&&e.clientX<dialog.offsetLeft+dialog.offsetWidth&&e.clientY>dialog.offsetTop&&e.clientY<dialog.offsetTop+dialog.offsetHeight))dialog.close()};
}
function locate(e,rubbingCrown=false){
  const x=(e.clientX-ox)/scale,y=(e.clientY-oy)/scale;
  handX=x;handY=y;lookTime=time;
  const local=tailLocal(x,y);
  return {x,y,zone:part(x,y,local,rubbingCrown),local};
}
function pressure(e){
  if(e.pointerType!=='mouse'&&e.pressure>0&&e.pressure!==.5)return clamp(e.pressure,.05,1);
  return null;
}
// Track deliberate travel in game coordinates, independent of event rate.
// Keep the direction until it turns back, so circles count as well as strokes.
function trackRub(p,x,y,zone,now){
  if(!zone||onTail(zone)||mode!=='pet'||night||smallMotion){
    p.rub=null;
    return;
  }
  const r=p.rub;
  if(!r||now-r.last>480){
    p.rub={x,y,start:now,last:now,dx:0,dy:0,turns:0,ready:false};
    return;
  }
  const dx=x-r.x,dy=y-r.y;
  if(hypot(dx,dy)<6)return;
  if(dx*r.dx+dy*r.dy<=0){
    if(r.dx||r.dy)r.turns++;
    r.dx=dx;r.dy=dy;
  }
  r.x=x;r.y=y;r.last=now;
  if(r.turns>=2&&now-r.start>=3000){
    r.ready=true;
    swing.widePasses=2;
  }
}
function begin(e){
  if(e.button!==0)return;
  enableSound();let {x,y,zone,local}=locate(e);
  if(!zone){puff(x,y,2,'shine');return}
  screenCanvas.setPointerCapture(e.pointerId);
  const p={x,y,zone,age:0,dx:0,dy:0,dist:0,speed:0,force:.2,last:e.timeStamp,pressure:pressure(e),
    size:clamp((max(e.width,e.height)-4)/32),reversals:0};
  if(onTail(zone))p.grip=gripTail(x,y,local);
  if(zone==='tip'&&mode==='pet')p.tipStart={x,y};
  trackRub(p,x,y,zone,e.timeStamp);
  pointers.set(e.pointerId,p);
  if(night&&zone==='nose'){toggleSleep(false);return}
  if(night)return;
  updateRoundEyes(performance.now(),true);
  patSound(zone,x);
  if(mode==='pet'&&!smallMotion&&!onTail(zone))noticePet();
  if(zone==='belly'){
    discover(2);tapSpring('press',9);
    if(++belly%3===0)say('咕噜噜……');
  }else if(zone==='ear'){
    tapSpring(x<350?'left':'right',8);discover(1);wiggle=1.9;
    say(m.soft<.5?'是尾巴自己动的。':'尾巴，停一下呀！');
  }else if(zone==='nose'){
    tapSpring('boop',18);say('啵！',1.5);
  }else if(zone==='paw'){
    tapSpring('arm',8);say('握爪！',1.8);
  }else{
    tapSpring('squish',6);
    // A quick tap can start and end between two animation frames.
    if(zone==='crown'&&!smallMotion)swing.widePasses=2;
    if((zone==='head'||zone==='crown')&&++pat%3===0)say(m.soft<.5?'……没躲。':'再五分钟……');
    if(onTail(zone))wiggle=.74;
  }
  puff(x,y-19,1,mode==='comb'||m.soft<.35?'shine':'heart');
}
function drag(e){
  const p=pointers.get(e.pointerId);
  let {x,y,zone,local}=locate(e,p?.zone==='crown');
  if(!p){screenCanvas.style.cursor=zone?(mode==='comb'?'crosshair':'grab'):'default';return}
  const dx=x-p.x,dy=y-p.y,d=hypot(dx,dy),sec=clamp((e.timeStamp-p.last)/1000,.006,.11);
  if(d>1.3&&dx*p.dx+dy*p.dy<-.22*d*hypot(p.dx,p.dy))p.reversals++;
  const speed=clamp(d/sec/990);
  // A sweep can carry the held section behind the head. Keep the grip on
  // that arc, but let a stroke towards the body transfer to the face or paws.
  const hitTip=zone==='tip';
  const obscured=zone&&!onTail(zone);
  if(p.grip&&mode==='pet'&&!onTail(zone)){
    const radial=abs(radiusAt(x,y)-p.grip.radius);
    if(radial<34||(radial<100&&(!zone||abs(bearing(x,y)-p.grip.bearing)>.2)))zone=p.zone;
  }
  // A grip may keep its old zone even outside the silhouette. Re-anchor
  // from the actual hit, including when a circle returns to the same tuft.
  if(mode==='pet'&&p.tipStart&&hypot(x-p.tipStart.x,y-p.tipStart.y)<=clamp(60/scale,60,130)){
    zone='tip';
  }else{
    p.tipStart=mode==='pet'&&hitTip?{x,y}:null;
  }
  if(onTail(zone)){
    if(!p.grip)p.grip=gripTail(x,y,local);
    p.grip.row=local.v-clamp(local.v-p.grip.row,-64,64);
  }else p.grip=null;
  trackRub(p,x,y,zone,e.timeStamp);
  if(zone&&d>0){
    p.dist+=d;
    if(!(p.grip&&obscured)&&p.dist>(p.trail||0)+5){
      const angle=Math.atan2(dy,dx)-(p.grip?tailPoint(local.u,local.v).angle:0);
      wisps.push({x,y,angle,age:0,brush:mode==='comb',power:p.force,local:p.grip?local:null});
      if(wisps.length>50)wisps.shift();
      p.trail=p.dist;
    }
    if(p.dist>(p.pop||0)+145){puff(x,y-24,1,mode==='comb'||m.soft<.35?'shine':'heart');p.pop=p.dist}
  }
  Object.assign(p,{x,y,zone,dx:p.dx*.39+dx*.61,dy:p.dy*.39+dy*.61,speed:p.speed*.5+speed*.5,last:e.timeStamp,pressure:pressure(e)});
}
function release(e){
  let p=pointers.get(e.pointerId);if(!p)return;
  if(p.tipStart)nap=0;
  p.released=true;pointers.delete(e.pointerId);
  if(p.zone){
    if(!night)updateRoundEyes(performance.now(),true);
    tapSpring('bump',-p.force*6);
  }
  screenCanvas.style.cursor='grab';
}
screenCanvas.onpointerdown=begin;screenCanvas.onpointermove=drag;
screenCanvas.onpointerup=screenCanvas.onpointercancel=screenCanvas.onlostpointercapture=release;
screenCanvas.oncontextmenu=e=>e.preventDefault();
window.onblur=()=>pointers.clear();
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){pointers.clear();if(audio)audio.suspend()}else if(sound&&audio)audio.resume();
});
screenCanvas.onkeydown=e=>{
  if(e.code==='Space'&&!e.repeat){
    e.preventDefault();enableSound();tapSpring('squish',17);wiggle=1.2;discover(0);
    keyPetUntil=time+.65;
    puff(330,164,2,m.soft<.35?'shine':'heart');patSound('head');
  }
};

function ease(a,b,x){
  const f=clamp((x-a)/(b-a));
  return f*f*(3-2*f);
}
// Use elapsed milliseconds so slow frames don't stretch the interaction windows.
function updateRoundEyes(now,touching,feeding=false){
  if(playStarted!==null){
    const triggerAt=playStarted+30000;
    // Check the deadline itself, even if the next frame arrives slightly late.
    if(now>=triggerAt&&triggerAt-lastPlay<=2000){
      roundEyesUntil=triggerAt+3000;
      playStarted=null;
    }else if(now-lastPlay>2000)playStarted=null;
  }
  if(now<roundEyesUntil){
    if(touching)roundEyesUntil=now+3000;
    return;
  }
  if(touching||feeding){
    playStarted??=now;
    lastPlay=now;
  }
}
// Immediate reactions and gradually letting his guard down run on separate clocks.
function mood(dt,n,speed,ear){
  const keyboard=time<keyPetUntil;
  const before=comfort;
  const returning=time-lastContact>.5&&m.missing>.48;
  if(!night&&(n||keyboard)){
    lastContact=time;
    const stroke=keyboard?1:clamp(speed/.18);
    const rate=.059+.093*stroke+(ear ? .022 : 0)+(n>1 ? .018 : 0);
    comfort=min(1,comfort+dt*rate);
  }else if(time-lastContact>4||night){
    comfort=max(0,comfort-dt/11);
  }
  m.soft=ease(.09,.98,comfort);
  if(before<.98&&comfort>=.98){
    discover(8);say('……再摸五分钟。');
    puff(m.headX+108,m.headY-117,3);
  }
  const idle=time-lastContact;
  const longing=night||n||meals.length||keyboard?0:ease(3.6,5.8,idle)*ease(.16,.53,comfort);
  if(returning&&!night&&(n||keyboard)){
    // A brief nuzzle towards the returning hand, without moving the hit area far.
    const dir=keyboard?0:clamp((handX-350)/120,-1,1);
    tapSpring('nuzzleX',dir*225);
    tapSpring('nuzzleY',keyboard?-140:clamp((handY-262)/130,-1,1)*150);
    wiggle=1.15;
    puff(m.headX+dir*114,m.headY-98,2);
  }
  m.missing=clamp(spring('missing',longing,dt,30,11));
  m.cool=(1-m.soft)*(1-.62*m.missing)*(1-m.sleep);
  const now=performance.now();
  if(!night)updateRoundEyes(now,n||keyboard);
  // Linger for 0.2 seconds, then ease back over the remaining 2.8 seconds.
  m.roundEyes=min(m.roundEyes+dt/.2,ease(0,2800,roundEyesUntil-now));
}
function animate(dt,elapsed=dt){
  let n=0,press=0,force=0,fast=0,ear=0,head=0,tail=0,dx=0,dy=0,tip=false,rouse=false,speed=0;
  for(const p of pointers.values()){
    if(!p.zone)continue;
    p.age+=dt;n++;
    p.speed*=exp(-7*dt);p.dx*=exp(-7*dt);p.dy*=exp(-7*dt);
    const strength=p.pressure??clamp(.18+.36*p.size+.46*p.speed+.39*clamp(p.age/1.25));
    p.force+=(strength-p.force)*(1-exp(-20*dt));
    force=max(force,p.force);speed=max(speed,p.speed);
    dx+=clamp(p.dx*.075,-1,1);dy+=clamp(p.dy*.075,-1,1);
    if(!p.tipStart&&p.reversals>=2&&p.speed>.34&&mode==='pet'&&!night)fast=max(fast,p.speed);
    if(mode==='pet'&&onTail(p.zone)){
      // Ignore individual speed spikes and brief slips across the midpoint.
      const rough=p.speed>.52;
      p.rush=clamp((p.rush||0)+(rough?dt:-2*dt),0,.22);
      p.slip=p.tipStart?0:(p.slip||0)+elapsed;
      if(p.tipStart||(nap>0&&p.slip<.22)){
        if(p.rush>.14)rouse=true;
        else tip=true;
      }
    }
    if(p.zone==='tail'||p.zone==='tip'){
      tail=p.force;
      if(mode==='comb'&&p.dist>18)cuddle+=dt*p.speed*2.4;
    }
    if(p.zone==='ear'){ear=p.x<m.headX?-1:1;discover(1)}
    if(p.zone==='head'||p.zone==='crown'||p.zone==='nose'){
      head=p.force;if(p.dist>32||p.age>1)discover(0);
    }
    if(p.zone==='belly'){
      press=p.force;
      if(p.age>1.05&&p.speed<.2)discover(7);
    }
  }
  if(cuddle>.81){
    cuddle=0;guest=5.3;discover(4);say('尾巴里有怪！');patSound('ear');
  }
  if(n>1){discover(7);press=max(.6,press)}
  if(night)fast=0;
  if(fast&&m.laugh<.18){patSound('paw');say('嘿嘿，好痒！',2);discover(3)}
  if(rouse&&night)toggleSleep(false);
  if(tip&&!rouse&&!night&&n===1){
    // Keep the hold close to three real seconds even on slower displays.
    nap+=elapsed;
    if(nap>=3-1e-6){discover(5);toggleSleep(true,true)}
  }else nap=0;
  if(meals.length){
    const food=meals[0];food.age+=dt;
    if(food.age>.73&&!food.gone){
      food.gone=true;discover(6);tapSpring('eat',20);puff(m.headX,m.headY+40,7);
      tone(430,105,.21);tone(523,659,.14,.3,.19);wiggle=2.4;say('诶？只吃了一口……');
    }
    if(food.age>1.15)meals.shift();
  }
  guest=max(0,guest-dt);wiggle=max(0,wiggle-dt);
  m.guest=clamp(spring('guest',guest>0?1:0,dt));
  // Give each cue time to read before the next one starts.
  m.droop=clamp(spring('droop',night?1:ease(.26,.7,nap),dt,175,21));
  const yawn=ease(1.67,2.15,nap)*(1-ease(2.32,2.82,nap));
  m.yawn=clamp(spring('yawn',yawn,dt,215,24));
  m.sleep=clamp(spring('sleep',night?1:.86*ease(.6,2.9,nap),dt,42,12));
  mood(dt,n,speed,ear);
  m.laugh=clamp(spring('laugh',fast?1:0,dt,87,12));
  m.press=clamp(spring('press',press*1.45,dt,168,14),0,1.3);
  m.squish=spring('squish',head*1.4,dt,165,15);
  m.boop=clamp(spring('boop',0,dt,115,11));m.eat=clamp(spring('eat',meals.length?.5:0,dt));
  m.arm=spring('arm',n>1?1:meals.length?.82:m.press*.54,dt);
  m.bump=spring('bump',0,dt,170,10);
  m.joy=clamp(spring('joy',n?min(1,.67+force):wiggle>.5?.72:0,dt,53,12));
  const warmth = night ? 0 : max(m.laugh, abs(ear), n > 1 ? 1 : 0, (head || press) ? .85 : 0);
  m.blush=clamp(spring('blush',warmth*(.1+.9*m.soft),dt,30,10));
  m.ear={'-1':spring('left',ear===-1?1:0,dt,177,12),1:spring('right',ear===1?1:0,dt,177,12)};
  m.lean=spring('lean',dx*10,dt);
  m.breath=sin(time*(night?1.65:2.25))*(smallMotion?.006:.018);
  m.tilt=spring('tilt',ear*.145+dx*.065+.088*m.sleep-.095*m.missing,dt)+.027*sin(time*1.55)+.04*m.laugh*sin(time*17);
  m.headX=350+m.lean*1.4+m.sleep*9+spring('nuzzleX',0,dt,54,12);
  m.headY=262-202*m.breath+12*m.squish+dy*4+23*m.sleep+6*m.press+5*m.laugh*sin(time*19)
    +8*m.cool+12*m.missing-(smallMotion?0:9*m.yawn)+spring('nuzzleY',0,dt,54,12);
  m.fluff=spring('fluff',tail*.043+min(.04,cuddle*.06)+.03*m.guest,dt,64,10);
  const excite=clamp(wiggle+.5*m.joy+.52*m.laugh+abs(ear));
  moveTail(dt,excite);
  if(time>blink+.24)blink=time+2.3+Math.random()*4;
  const shut=clamp(1-abs(time-blink-.12)/.115);
  const bliss=m.joy*(.12+m.soft*.95*ease(.15,.91,sin(time*2.65)))*(1-m.roundEyes);
  const slowBlink=.73*ease(.73,1.06,nap)*(1-ease(1.09,1.46,nap));
  const squeeze=ease(.04,.42,m.yawn);
  m.eyes=clamp(1-max(shut,slowBlink,m.sleep*1.52,squeeze,bliss,m.laugh,m.eat*1.5)+m.boop);
  const looking=time-lookTime<3;
  m.lookX=spring('eyeX',looking?clamp((handX-350)/190,-1,1):.23*sin(time),dt);
  m.lookY=spring('eyeY',looking?clamp((handY-262)/130,-1,1):-m.missing,dt);
  if(audio&&hum&&sound){
    const t=audio.currentTime;
    hum.gain.setTargetAtTime((night?.085:m.joy*.09)*(.65+.3*sin(time*3.6)),t,.12);
    const comb=mode==='comb';
    brush.frequency.setTargetAtTime((comb?760:480)+speed*420,t,.08);
    air.gain.setTargetAtTime(Math.sqrt(speed)*(comb?.09:.07)*(night?.4:1),t,.09);
  }
  if(time>speechUntil)$('talk').classList.add('hide');
}
const patch=sheet(1,1);
function knead(p){
  const {x,y,force,dx,dy}=p;
  const r=69+37*force,px=scale*dpr,k=2*r*px;
  if(patch.width<k)patch.width=patch.height=Math.ceil(k+4);
  const a=patch.getContext('2d');a.clearRect(0,0,k,k);
  a.drawImage(screenCanvas,(ox+scale*x)*dpr-k/2,(oy+scale*y)*dpr-k/2,k,k,0,0,k,k);
  c.save();c.translate(x,y);
  const dragX=clamp(dx*1.1,-1,1)*force*12,dragY=clamp(dy*1.1,-1,1)*force*11;
  // Nested rings compress the nap under each fingertip, including simultaneous touches.
  for(let i=13;i>0;i--){
    const f=i/14,q=(1-f*f)**2,sz=r*(1-q*force*.39);
    c.save();c.beginPath();c.arc(0,0,r*f,0,tau);c.clip();
    c.drawImage(patch,0,0,k,k,-sz+dragX*q,-sz+(dragY+13*force)*q,sz*2,sz*2);c.restore();
  }
  c.globalCompositeOperation='source-atop';
  spot(c,0,-5,r*.74,r*.67,`rgba(3,2,12,${.25+force*.47})`);
  c.strokeStyle=`rgba(231,215,232,${.08+.2*force})`;c.lineWidth=3;
  c.beginPath();c.arc(0,0,r*.46,.61,2.31);c.stroke();c.restore();
}
function touchFX(dt){
  c.save();c.globalCompositeOperation='source-atop';
  for(let i=wisps.length-1;i>=0;i--){
    const w=wisps[i];w.age+=dt;
    const f=1-w.age/(w.brush?2:.72);
    if(f<=0){wisps.splice(i,1);continue}
    const pos=w.local?tailPoint(w.local.u,w.local.v):w;
    if(w.local&&!onTail(part(pos.x,pos.y,w.local)))continue;
    c.save();c.translate(pos.x,pos.y);c.rotate(w.angle+(w.local?pos.angle:0));
    c.globalAlpha=f*(w.brush?.33:.17);
    let n=w.brush?14:10;
    for(let j=-n;j<=n;j++){
      const y=j*2.3,l=(1-abs(j)/(n+1))*(17+w.power*34)+4*sin(j*48);
      line(c,`M-9 ${y}q${l*.61} ${sin(j)*6} ${l} ${y*.27*f}`,j%2?'#ddd9ed':'#08081c',j%2?.95:1.45);
    }
    c.restore();
  }
  c.restore();
  for(let p of pointers.values())if(p.zone){
    if(mode==='pet'){
      if(!p.grip||onTail(part(p.x,p.y)))knead(p);
    }
    else{
      c.save();c.translate(p.x,p.y);c.rotate(.57);
      line(c,'M-9 13L-7 72Q0 80 8 72L9 10','#edb66e');
      oval(c,0,-6,31,42,'#347971');oval(c,0,-11,30,39,'#90e2c7');
      oval(c,-8,-25,11,16,'#dcffeb97',.46);c.restore();
    }
  }
}
function drawPudding(c,f){
  // 盘沿和布丁在盘面上的投影
  oval(c,0,34,59,16,wash(c,33,17,'#dfcfbb','#b89e94'));
  oval(c,0,30,60,16,'#fffdf4');
  oval(c,0,31,53,12,wash(c,19,24,'#c7afa0','#fff2d5'));
  oval(c,3,30,47,11,'#a45428a8');

  // 以底部为支点，盘子保持稳定
  const sway=.075*sin(2*tau*f)*sin(PI*f);
  c.transform(1,0,sway,1,-26*sway,0);
  const body=new Path2D('M-32 -28L-45 23C-50 43 50 43 45 23L32 -28Z');
  line(c,body,stops(c.createLinearGradient(-44,0,44,0),
    ['#e89532','#ffdf73','#fff1a1','#ffda62','#efa034','#c96a29']));
  line(c,body,wash(c,-19,56,'#d7662280','#ffdb4300','#ffed8500','#cf641e85'));
  oval(c,-25,5,4,14,'#fffbd4df',.22);
  oval(c,-29,23,3,3,'#fffbd4bd');

  // 焦糖沿弧形边缘垂下
  line(c,'M-32 -28C-31 -16 31 -16 32 -28L35 -15C34 -9 30 -14 29 -3C28 6 18 5 18 -5C18 -18 1 -6 -14 -12C-22 -15 -19 -6 -26 -8Q-34 -10 -34 -19Z',
    stops(c.createLinearGradient(-34,0,34,0),['#9f3d18','#e7802d','#b34715','#732514']));
  oval(c,0,-28,32.5,10,wash(c,-38,20,'#ad4216','#f69a38'));
  oval(c,-19,-26,8,2,'#ffdb89',.2);
  oval(c,5,-27,14,5,'#802113a6');
  oval(c,0,-39,12,12,glow(c,-5,-44,18,'#ffab82','#ff5043','#b2182a'));
  oval(c,-5,-44,3.5,2.4,'#fff2d9',-.6);
}
function extras(dt){
  for(let i=sparks.length-1;i>=0;i--){
    let s=sparks[i];s.age+=dt;
    if(s.age>1.3){sparks.splice(i,1);continue}
    if(s.age<0)continue;
    let f=s.age/1.3;s.x+=dt*s.vx;s.y-=dt*90;
    c.save();c.translate(s.x,s.y);c.rotate(sin(time*4+i)*.26);c.globalAlpha=clamp(2-2*f);
    let r=s.r*clamp(f*8);
    if(s.kind==='shine')flash(c,0,0,r,'#fff8a5');
    else{c.scale(r,r);line(c,'M0 1C-2 -.45 -.6 -1.47 0 -.53C.63 -1.47 1.9 -.45 0 1','#ff9395')}
    c.restore();
  }
  // Signal a successful hold before the first slow blink.
  if(!night&&nap>.18){
    c.save();
    c.font='bold 30px sans-serif';c.fillStyle='#fff6dd';
    c.lineWidth=4;c.lineJoin='round';c.strokeStyle='#36344d';
    for(let i=0;i<3;i++){
      const f=clamp((nap-.18-i*.79)/1.24);
      const x=m.headX-96-46*f,y=m.headY-46-88*f;
      c.globalAlpha=ease(0,.15,f)*(1-ease(.68,1,f));
      c.strokeText('z',x,y);c.fillText('z',x,y);
    }
    c.restore();
  }
  if(night){
    c.save();c.fillStyle='#fffde9';c.font='bold 34px sans-serif';
    for(let j=0;j<3;j++){
      let f=(time*.38+j/3)%1;c.globalAlpha=sin(f*PI);
      c.fillText('z',212-f*61,204-f*134);
    }
    c.restore();
  }
  if(meals.length&&!meals[0].gone){
    const f=clamp(meals[0].age/.74);
    c.save();c.translate(m.headX+190*(f-1),m.headY+52+175*(1-f)**2-61*sin(f*PI));c.rotate(.18*sin(f*tau));
    const s=sin(PI*f)**.4;c.scale(s,s);drawPudding(c,f);c.restore();
  }
}
function frame(now){
  const elapsed=min(.15,(now-previous)*.001),dt=min(.045,elapsed);previous=now;
  if(!document.querySelector('dialog[open]')){
    time+=dt;animate(dt,elapsed);
    c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,W,H);
    c.save();c.translate(ox,oy);c.scale(scale,scale);
    monster(c,time,m);touchFX(dt);extras(dt);c.restore();
  }
  requestAnimationFrame(frame);
}
coats();resize();
window.addEventListener('resize',resize);
requestAnimationFrame(frame);
