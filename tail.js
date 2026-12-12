'use strict';
// The tail texture is upright. Its centre line runs from (656,552) up to the tip.
// All poses start on the same hip joint, in the monster's coordinate system.
const hip={x:362,y:466};
const axis=656,tailBase=552,tailLength=548;
const onTail=zone=>zone==='tail'||zone==='tip';
const swing={phase:1.42,angle:1,velocity:0,follow:1,holding:false,side:1};
const bearing=(x,y)=>Math.atan2(x-hip.x,hip.y-y);
const radiusAt=(x,y)=>hypot(x-hip.x,y-hip.y);
const sections=[];
const stepSize=6,baseIndex=11; // includes the texture margin below the hip
const narrowView=()=>clamp((1170-W/scale)/342);

function gripTail(x,y,local){
  return {angle:swing.angle,bearing:bearing(x,y),radius:radiusAt(x,y),row:local.v,flex:swing.follow-swing.angle};
}

function moveTail(dt,excitement){
  const happy=clamp(spring('tailJoy',excitement,dt,48,12));
  const narrow=narrowView();
  const amplitude=1.075+.3*happy-.18*narrow;
  const held=[];
  for(const p of pointers.values()){
    if(p.grip&&onTail(p.zone))held.push(p);
  }
  let goal;
  if(held.length){
    // A tangential pull turns the entire tail. A radial stroke can still comb it.
    const p=held[0],g=p.grip;
    const turn=bearing(p.x,p.y)-g.bearing;
    const delta=Math.atan2(sin(turn),cos(turn));
    const limit=1.39-.2*narrow;
    goal=clamp(g.angle+delta*(mode==='comb' ? .15 : 1.21),-limit,limit);
    if(!swing.holding)swing.velocity*=.12;
    swing.holding=true;
  }else{
    if(swing.holding){
      // Rejoin the sweep at the release angle, keeping its direction of travel.
      const phase=Math.asin(clamp(swing.angle/amplitude,-1,1));
      swing.phase=swing.velocity<0?PI-phase:phase;
      swing.holding=false;
    }
    if(m.sleep<.12&&m.missing<.12&&abs(swing.angle)>.24)swing.side=Math.sign(swing.angle);
    const settle=max(m.sleep,m.missing*.81);
    swing.phase+=dt*(1.28+happy*3.17)*(1-.92*settle);
    const drive=smallMotion ? .89+.08*sin(swing.phase) : amplitude*sin(swing.phase);
    goal=drive*(1-settle)+swing.side*settle*(1.13+.18*m.sleep-.2*narrow);
  }
  const steps=max(1,Math.ceil(dt*120)),h=dt/steps;
  for(let j=0;j<steps;j++){
    const k=held.length?385:222;
    swing.velocity+=((goal-swing.angle)*k-(held.length?33:21)*swing.velocity)*h;
    swing.angle+=swing.velocity*h;
    const flex=held.length?held[0].grip.flex:0;
    swing.follow+=(swing.angle+flex-swing.follow)*(1-exp(-h*6));
  }
  poseTail(held,dt);
}

// Integrate tangent directions from the hip. The root rotates through the full
// arc; only a smaller bend and the delayed turn of the tip are added to it.
function poseTail(held,dt){
  const narrow=narrowView();
  const lag=.56*Math.tanh((swing.follow-swing.angle)*1.65);
  const curl=1.31*sin(swing.angle);
  const projection=1-(.245+.072*ease(.83,1.19,abs(swing.angle)))*narrow;
  // Upright, part of the tail points away from the viewer. On either side
  // its full length is visible; leave extra headroom on a portrait screen.
  const reach=1+.082*sin(swing.angle)**2+.11*clamp(oy/scale/200-1)*narrow;
  let x=hip.x,y=hip.y;
  const last=Math.ceil((tailBase-pelt.tail.y0)/stepSize);
  const blend=1-exp(-dt*14);
  for(let i=-baseIndex;i<=last;i++){
    const v=tailBase-i*stepSize,s=clamp((tailBase-v)/tailLength);
    const a=sections[i+baseIndex]??={width:1,stretch:1};
    let pinch=0,pull=0;
    for(const p of held){
      const g=p.grip,w=exp(-(((v-g.row)/124)**2));
      pinch+=w*p.force;
      pull+=w*clamp((radiusAt(p.x,p.y)-g.radius)/105,-1,1);
    }
    const width=1+(m.fluff*1.3+.016*sin(time*2.18-3*s))*s-.14*min(1,pinch);
    const stretch=1+.15*clamp(pull,-1,1)*(mode==='comb' ? .25 : 1)-.045*min(1,pinch);
    a.width+=(width-a.width)*blend;
    a.stretch+=(stretch-a.stretch)*blend;
    const angle=swing.angle+lag*s-curl*s*s;
    a.cos=cos(angle);a.sin=sin(angle);a.angle=angle;
    if(i<0){
      a.x=hip.x+i*stepSize*a.sin*projection;
      a.y=hip.y-i*stepSize*a.cos;
    }else{
      if(i>0){
        const prev=sections[i+baseIndex-1];
        x+=stepSize*.5*(prev.sin+a.sin)*a.stretch*projection*reach;
        y-=stepSize*.5*(prev.cos+a.cos)*a.stretch*reach;
      }
      a.x=x;a.y=y;
    }
    a.xx=a.width*a.cos*projection;
    a.xy=a.width*a.sin;
  }
}

function tailPoint(u,v){
  const i=clamp(baseIndex+(tailBase-v)/stepSize,0,sections.length-1);
  const a=sections[Math.floor(i)],b=sections[Math.ceil(i)],t=i-Math.floor(i);
  const x=a.x+(b.x-a.x)*t+(u-axis)*(a.xx+(b.xx-a.xx)*t);
  const y=a.y+(b.y-a.y)*t+(u-axis)*(a.xy+(b.xy-a.xy)*t);
  return {x,y,angle:a.angle+(b.angle-a.angle)*t};
}

// Signed distance to each successive cross-section changes sign at the
// touched strand, even when the tail is nearly horizontal.
function tailLocal(x,y){
  let lo=0,hi=sections.length-1;
  const side=a=>(x-a.x)*a.xy-(y-a.y)*a.xx;
  while(hi-lo>1){
    const i=(lo+hi)>>1;
    if(side(sections[i])>0)lo=i;else hi=i;
  }
  const a=sections[lo],b=sections[hi],d=side(a);
  const t=clamp(d/(d-side(b)||1));
  const dx=x-a.x-t*(b.x-a.x),dy=y-a.y-t*(b.y-a.y);
  const xx=a.xx+t*(b.xx-a.xx),xy=a.xy+t*(b.xy-a.xy);
  return {u:axis+(dx*xx+dy*xy)/(xx*xx+xy*xy),v:tailBase-(lo+t-baseIndex)*stepSize};
}
function drawTail(c){
  const weight=tailPoint(axis,254);
  const low=clamp((weight.y-145)/340);
  spot(c,weight.x,565,238,37,night?`rgba(12,23,59,${low*.46})`:`rgba(52,52,69,${low*.24})`);
  const {img,x0,y0,w,h}=pelt.tail;
  for(let i=1;i<sections.length;i++){
    const a=sections[i],b=sections[i-1];
    const row=tailBase-(i-baseIndex)*stepSize-y0;
    const overlap=.65+abs(b.angle-a.angle)*115;
    c.save();
    c.transform((a.xx+b.xx)*.5,(a.xy+b.xy)*.5,(b.x-a.x)/stepSize,(b.y-a.y)/stepSize,a.x,a.y);
    c.drawImage(img,0,(row-overlap)*img.height/h,img.width,(stepSize+2*overlap)*img.height/h,
      x0-axis,-overlap,w,stepSize+2*overlap);
    c.restore();
  }
}
