'use strict';
// The tail texture is upright. Its centre line runs from (656,552) up to the tip.
// All poses start on the same hip joint, in the monster's coordinate system.
const hip={x:362,y:466};
const axis=656,tailBase=552,tailLength=548;
const onTail=zone=>zone==='tail'||zone==='tip';
const swing={phase:1.42,angle:1,velocity:0,follow:1,depth:.08,holding:false,side:1};
// Camera above the hip, looking along -Z. Positive Z points towards the player.
const camera={distance:1250,rise:174};
const tailAspect=()=>1-.31*narrowView();
const bearing=(x,y)=>Math.atan2((x-hip.x)/tailAspect(),hip.y-y);
const radiusAt=(x,y)=>hypot(x-hip.x,y-hip.y);
const sections=[];
const stepSize=6,baseIndex=11; // includes the texture margin below the hip
const narrowView=()=>clamp((1170-W/scale)/342);

function gripTail(x,y,local){
  return {angle:swing.angle,bearing:bearing(x,y),radius:radiusAt(x,y),row:local.v,anchor:local,
    flex:swing.follow-swing.angle,depth:swing.depth};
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
    // Steer from the projected point that was grabbed, even as the tip curls.
    const anchor=tailPoint(g.anchor.u,g.anchor.v);
    const turn=bearing(p.x,p.y)-(mode==='comb' ? g.bearing : bearing(anchor.x,anchor.y));
    const delta=Math.atan2(sin(turn),cos(turn));
    const limit=1.39-.2*narrow;
    goal=clamp(mode==='comb' ? g.angle+.15*delta : swing.angle+delta,-limit,limit);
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
  // Sweep out towards the viewer, then curl away on the return. At the same
  // front-view angle the outward and return strokes occupy different depths.
  const travel=clamp(swing.velocity/(1.36+4.75*happy),-1,1);
  const spread=clamp(abs(swing.angle)/1.06);
  const pitch=held.length ? held[0].grip.depth+.105*held[0].force :
    -.49+.665*spread*spread+travel*(.62*sin(swing.angle)-.045)-.32*m.sleep;
  swing.depth+=(pitch-swing.depth)*(1-exp(-dt*11));
  poseTail(held,dt);
}

// Integrate unit tangents in 3D before projecting. Foreshortening follows
// from the turn in space, not a change in the length of the relaxed tail.
function poseTail(held,dt){
  const narrow=narrowView();
  const lag=.49*Math.tanh((swing.follow-swing.angle)*1.65);
  const curl=1.24*sin(swing.angle);
  const projection=tailAspect();
  const reach=1.095+.102*clamp(oy/scale/200-1)*narrow;
  const arc=.35+.86*clamp(abs(swing.angle)/1.06);
  const {distance,rise}=camera;
  let x=0,y=0,z=0;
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
    const yaw=swing.angle+lag*s-curl*s*s;
    const pitch=swing.depth*(.63+.74*s)+arc*(s-.5);
    a.tx=sin(yaw)*cos(pitch);
    a.ty=-cos(yaw)*cos(pitch);
    a.tz=sin(pitch);
    if(i<0){
      x=i*stepSize*a.tx;y=i*stepSize*a.ty;z=i*stepSize*a.tz;
    }else if(i===0){
      x=y=z=0;
    }else{
      const prev=sections[i+baseIndex-1];
      const step=stepSize*.5*a.stretch*reach;
      x+=step*(prev.tx+a.tx);
      y+=step*(prev.ty+a.ty);
      z+=step*(prev.tz+a.tz);
    }
    const size=distance/(distance-z);
    a.z=z;a.size=size;
    a.x=hip.x+projection*size*x;
    a.y=hip.y-rise+size*(y+rise);
    // Project the tangent as well, so that the fur wraps across the bend.
    const dx=a.tx+x*a.tz/(distance-z);
    const dy=a.ty+(y+rise)*a.tz/(distance-z);
    const radius=a.width*size/hypot(dx,dy);
    a.xx=-dy*radius*projection;
    a.xy=dx*radius;
    a.angle=Math.atan2(dx,-dy);
  }
}

function tailPoint(u,v){
  const i=clamp(baseIndex+(tailBase-v)/stepSize,0,sections.length-1);
  const a=sections[Math.floor(i)],b=sections[Math.ceil(i)],t=i-Math.floor(i);
  const x=a.x+(b.x-a.x)*t+(u-axis)*(a.xx+(b.xx-a.xx)*t);
  const y=a.y+(b.y-a.y)*t+(u-axis)*(a.xy+(b.xy-a.xy)*t);
  return {x,y,z:a.z+(b.z-a.z)*t,size:a.size+(b.size-a.size)*t,angle:a.angle+(b.angle-a.angle)*t};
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
  const {img,x0,y0,w,h}=pelt.tail;
  for(let i=1;i<sections.length;i++){
    const a=sections[i],b=sections[i-1];
    const row=tailBase-(i-baseIndex)*stepSize-y0;
    const overlap=.65+hypot(b.xx-a.xx,b.xy-a.xy)*122;
    c.save();
    c.transform((a.xx+b.xx)*.5,(a.xy+b.xy)*.5,(b.x-a.x)/stepSize,(b.y-a.y)/stepSize,a.x,a.y);
    c.drawImage(img,0,(row-overlap)*img.height/h,img.width,(stepSize+2*overlap)*img.height/h,
      x0-axis,-overlap,w,stepSize+2*overlap);
    c.restore();
  }
  shadeTail(c);
}

// This layer is drawn first. Confine light to its fur, then cast the shadow
// underneath it. The floor recedes towards the camera's horizon.
function shadeTail(c){
  const middle=tailPoint(axis,235),end=tailPoint(axis,94);
  const far=clamp(-middle.z/195);
  c.save();
  c.globalCompositeOperation='source-atop';
  const shade=night?'17,16,43':'12,10,27';
  spot(c,hip.x,hip.y-118,357,346,`rgba(${shade},.87)`);
  spot(c,middle.x,middle.y,360,390,`rgba(${shade},${.13+.58*far})`);
  const lit=tailPoint(axis-68-53*sin(middle.angle),192);
  c.save();c.translate(lit.x,lit.y);c.rotate(lit.angle);
  spot(c,0,0,155*lit.size,248*lit.size,`rgba(188,189,229,${(.19-.13*far)*(night ? .55 : 1)})`);
  c.restore();
  c.globalCompositeOperation='destination-over';
  const ground=hip.y-camera.rise+(565-hip.y+camera.rise)*middle.size;
  const low=clamp(1-(ground-middle.y)/455);
  const softness=1.4-.54*low;
  spot(c,middle.x*.78+end.x*.22,ground,218*middle.size*softness,42*softness,
    night?`rgba(12,23,59,${low*.52})`:`rgba(52,52,69,${low*.32})`);
  c.restore();
}
