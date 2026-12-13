'use strict';
// The tail texture is upright. Its centre line runs from (656,552) up to the tip.
// All poses start on the same hip joint, in the monster's coordinate system.
const hip={x:362,y:466};
const axis=656,tailBase=552,tailLength=548;
const onTail=zone=>zone==='tail'||zone==='tip';
// The root supplies the muscle stroke. The other joints retain momentum.
const swing={recovery:1,flick:0,angle:1,velocity:0,depth:.08,lift:0,holding:false,side:1,
  from:1,to:-.94,progress:0,stroke:0,petSide:0,petKind:'',widePasses:0,beat:0,duration:1.88,rest:.85};
const joints=[swing,...Array.from({length:5},()=>({angle:1,velocity:0,depth:.08,lift:0}))];
// Camera above the hip, looking along -Z. Positive Z points towards the player.
const camera={distance:1250,rise:174};
const tailAspect=()=>1-.35*narrowView();
const bearing=(x,y)=>Math.atan2((x-hip.x)/tailAspect(),hip.y-y);
const radiusAt=(x,y)=>hypot(x-hip.x,y-hip.y);
const sections=[];
const stepSize=6,baseIndex=11; // includes the texture margin below the hip
const narrowView=()=>clamp((1170-W/scale)/342);

function gripTail(x,y,local){
  return {angle:swing.angle,bearing:bearing(x,y),radius:radiusAt(x,y),row:local.v,anchor:local,
    depth:swing.depth,bend:joints.map(j=>j.angle-swing.angle),dip:joints.map(j=>j.depth-swing.depth)};
}

// Notice even a tap between frames. Sliding between body parts is still
// one greeting. Direct manipulation of the tail never requests a wave.
const attention={first:-10,last:-10,ask:false};
function noticePet(){
  if(time-attention.last>.45){
    attention.first=time;
    tipCurl.next=time+1.3;
  }
  attention.last=time;
  attention.ask=time-attention.first>.32;
}

// A centred stroke opens up the arc. Off-centre strokes keep it near the
// hand. Average contacts so a two-handed rub has no arbitrary leading side.
function tailCue(){
  let x=0,count=0,ear=false,belly=false,moving=false;
  const pet=!night&&!smallMotion&&mode==='pet';
  let crown=time<keyPetUntil,rubbing=false;
  if(pet){
    for(const p of pointers.values()){
      if(!p.zone||onTail(p.zone))continue;
      rubbing||=p.rub?.ready;
      if(p.zone==='crown'){crown=true;continue}
      const head=p.zone==='head'||p.zone==='ear'||p.zone==='nose';
      x+=p.x-(head?m.headX:hip.x);
      count++;
      moving||=p.speed>.085;
      ear||=p.zone==='ear';
      belly||=p.zone==='belly';
    }
  }
  if(!pet||meals.length)attention.ask=false;
  else if(count||crown)noticePet();
  // A sustained rub shares the crown sweep. Only motion renews the passes,
  // so a resting hand lets the current round trip finish.
  if(!pet||(count&&!rubbing))swing.widePasses=0;
  else if(crown)swing.widePasses=2;
  if(swing.widePasses){
    const changed=swing.petKind!=='wide';
    swing.petSide=0;
    swing.petKind='wide';
    return changed;
  }
  // Finish promised sweeps before hesitating and asking for another stroke.
  if(pet&&!count&&!crown){
    if(swing.petKind==='ask')return false;
    if(attention.ask&&time-attention.last>.08){
      attention.ask=false;
      swing.petKind='ask';
      swing.petSide=0;
      return true;
    }
  }
  // A dead band prevents head bobbing from repeatedly changing the cue.
  const side=abs(x)>count*(swing.petSide?34:54)?Math.sign(x):0;
  const comb=mode==='comb'&&!night&&!smallMotion;
  const kind=comb?'comb':!count?'':ear?'ear':belly?'belly':'head';
  // Rest on the favoured side until the next stroke of the hand.
  if(moving)swing.rest=min(swing.rest,.08);
  const changed=kind&&(side!==swing.petSide||kind!==swing.petKind);
  swing.petSide=side;
  swing.petKind=kind;
  return changed;
}

// Choose one destination at a time. A short inward stroke returns to the
// same flank even if the hand has lifted before it finishes.
function nextStroke(){
  const n=++swing.stroke,kind=swing.petKind,side=swing.petSide;
  const from=swing.from,flank=Math.sign(from)||swing.side;
  const wide=.94+.096*sin(2.4*n);
  const outer=abs(from)>.69;
  let to=-flank*wide;
  let rest=.03+.75*max(0,sin(n*2.4))**2;
  let duration=1.92+.36*cos(1.79*n);
  if(kind==='wide'){
    to=-flank;
    duration=1.18+.25*abs(from);
    rest=.09;
  }else if(kind==='ask'){
    to=flank*(outer ? .51 : .94);
    duration=.85;
    rest=.58;
  }else if(kind==='comb'){
    // Offer the near flank first, then leave time to catch it between sweeps.
    to=-flank;
    rest=.94;
  }else if(side){
    // Respond on the touched side first. After one or two local flicks,
    // sweep across and let the next stroke come back to the hand.
    const inward=outer&&flank===side;
    if(inward)swing.beat++;
    const sweep=swing.beat>=3||(swing.beat===2&&sin(1.7*n)>-.35);
    const short=(kind==='ear' ? .54 : .38)+.07*sin(n*1.7);
    to=side*(sweep ? -wide : inward ? short : wide);
    duration=(kind==='ear' ? .91 : 1.05)+.54*abs(to-from);
    rest=inward ? .26+.14*cos(n*1.8) : .02;
    if(inward&&swing.beat>1)rest+=1.65+.68*sin(n*1.3);
    if(sweep)swing.beat=0;
  }else if(kind==='belly'){
    // Keep the two small beats. Sometimes follow the long sweep with
    // another full sweep back before gathering in again.
    if(outer)swing.beat++;
    if(swing.beat<3){
      to=flank*(outer ? .39+.10*sin(n) : wide);
      duration=1.06+.14*cos(n);
      rest=.04;
    }else if(swing.beat===4||cos(1.7*n)<-.25)swing.beat=0;
  }else if(!kind&&(!outer||sin(n*2.4)>.86)){
    to=flank*(outer ? .38+.15*cos(n*1.7) : wide);
    duration=.87+.24*abs(to-from);
    rest=outer ? .34+.44*abs(sin(n)) : .06;
  }
  swing.to=to;
  swing.duration=duration;
  swing.rest=rest;
}

function driveTail(dt,happy,narrow){
  const changed=tailCue();
  const settle=max(m.sleep,m.missing);
  const quiet=swing.petKind ? 0 : m.cool*(1-happy);
  const delight=m.soft*m.joy;
  const amplitude=swing.petKind==='wide' ? 1.26-.15*narrow+.055*delight :
    swing.petKind==='comb' ? 1.23-.12*narrow+.06*happy :
    1.09-.18*narrow+(.24-.073*narrow)*happy-.08*quiet+.055*delight;
  if(changed){
    // Redirect the current sweep without resetting joint velocities.
    swing.holding=false;
    swing.from=swing.angle/amplitude;
    swing.progress=swing.beat=0;
    if(swing.petKind==='comb'){
      swing.to=Math.sign(swing.angle)||swing.side;
      swing.duration=.55+.36*abs(swing.to-swing.from);
    }else nextStroke();
    if(swing.petKind!=='ask')swing.rest=0;
  }else if(swing.holding){
    swing.holding=false;
    swing.from=swing.angle/amplitude;
    // Carry a moving release through. Ease back from a stationary hold.
    const dir=abs(swing.velocity)>.65 ? Math.sign(swing.velocity) : (swing.angle>0?-1:1);
    swing.to=dir;
    swing.progress=0;
    swing.duration=.92+.54*abs(swing.to-swing.from);
    swing.rest=.12;
  }
  if(abs(swing.angle)>.24&&settle<.12)swing.side=Math.sign(swing.angle);
  const asking=swing.petKind==='ask';
  if(swing.rest>0)swing.rest-=dt*(asking ? 1 : 1+2*happy);
  else{
    // The more relaxed he gets, the less he holds back. Vary the rhythm
    // of long happy sweeps without changing the location-based gestures.
    const tempo=1+1.75*happy-.32*quiet+delight*(.43+.19*cos(swing.stroke*2.3));
    swing.progress+=dt*(asking ? 1 : tempo)*(1-settle)/swing.duration;
    if(swing.progress>=1){
      swing.progress=0;
      swing.from=swing.to;
      if(asking||(swing.widePasses&&--swing.widePasses===0))swing.petKind='';
      nextStroke();
    }
  }
  const t=swing.progress;
  // A slightly faster push, then coast. On longer rests the tip curls
  // back for a beat before the next stroke.
  const u=.5-.5*cos(PI*(t+.34*t*(1-t)));
  const pause=max(0,sin((swing.stroke+1)*2.4));
  swing.flick=smallMotion ? 0 : -.13*swing.to*pause**2*(1-settle)*(1-happy)*
    sin(PI*max(0,(t-.70)/.30))**2;
  const aim=smallMotion ? .89+.048*sin(time*1.22) : amplitude*(swing.from+(swing.to-swing.from)*u);
  const flank=1.41+.13*m.sleep-.12*narrow-m.breath*1.45*m.sleep;
  return aim*(1-settle)+swing.side*settle*flank;
}

// Two damped rotations per joint, stepped at most 1/120 s at a time.
// The broad base resists bending. Softer outer joints trail through a turn.
function flexTail(h,happy,held){
  const grip=held[0]?.grip;
  // Release the bend over a fraction of a second, keeping existing velocity.
  swing.recovery=grip ? 0 : min(1,swing.recovery+7*h);
  const stiffness=grip ? 1 : swing.recovery;
  for(let i=1;i<joints.length;i++){
    const a=joints[i-1],b=joints[i],s=i/(joints.length-1);
    const frequency=(23-12*s)*(1+.68*happy);
    const drag=1.31-.37*s;
    const yaw=grip ? swing.angle+grip.bend[i] : a.angle+s**2*swing.flick;
    const pitch=grip ? swing.depth+grip.dip[i] : a.depth;
    b.velocity+=h*frequency*((yaw-b.angle)*frequency*stiffness-drag*b.velocity);
    b.lift+=h*frequency*((pitch-b.depth)*frequency*stiffness-drag*b.lift);
    b.angle+=h*b.velocity;
    b.depth+=h*b.lift;
  }
}

// Add a local bend after the main joints. A turn gathers the tip inward;
// on a quiet flank the tip can give a second, independent little hook.
const tipCurl={bend:0,velocity:0,at:-1,side:0,next:.22,lift:0,drape:0};
function flexTip(h,held){
  const tip=tipCurl;
  if(held.length){
    // Keep the shape that was grabbed, without pulling against the finger.
    tip.velocity=0;
    tip.side=0;
    tip.next=time+1.1;
    return;
  }
  const awake=!smallMotion&&!night&&mode==='pet';
  const resting=swing.rest>.12||m.missing>.6;
  if(awake&&resting&&time>=tip.next&&abs(swing.angle)>.68&&abs(swing.velocity)<.48){
    tip.at=time;
    tip.side=Math.sign(swing.angle);
    tip.next=time+4.6+1.4*sin(2.3*swing.stroke);
  }
  const age=time-tip.at;
  const slowAge=age/(1+.85*m.missing);
  const hook=tip.side*ease(.06,.23,slowAge)*(1-ease(.26,.69,slowAge));
  const t=swing.progress;
  const tuck=swing.to*ease(.59,.86,t)*(1-ease(.89,1,t));
  const strength=(1-.74*m.missing)*(1-m.sleep);
  const goal=awake ? -(.34*tuck+.48*hook)*strength : 0;
  // Gather quickly but let the weight of the fur slow the release.
  const frequency=abs(goal)>abs(tip.bend) ? 20 : 11;
  tip.velocity+=h*frequency*((goal-tip.bend)*frequency-1.48*tip.velocity);
  tip.bend+=h*tip.velocity;
}

function moveTail(dt,excitement){
  const happy=clamp(spring('tailJoy',excitement,dt,48,12));
  const narrow=narrowView();
  const held=[];
  for(const p of pointers.values()){
    if(!night&&p.grip&&onTail(p.zone))held.push(p);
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
    if(!swing.holding){
      for(const joint of joints){joint.velocity*=.2;joint.lift*=.2}
    }
    attention.ask=false;
    swing.holding=true;
    swing.petKind='';swing.petSide=0;swing.widePasses=0;
  }else{
    // Let the tail settle on the side where the player lulled it to sleep.
    if(night&&swing.holding&&abs(swing.angle)>.24)swing.side=Math.sign(swing.angle);
    goal=driveTail(dt,happy,narrow);
    const age=time-attention.first;
    const perk=mode==='pet'&&!night&&!smallMotion ?
      ease(0,.14,age)*(1-ease(.23,.75,age)) : 0;
    tipCurl.lift=spring('tipLift',perk,dt,210,22);
    const low=smallMotion ? 0 : max(.82*m.missing,m.sleep);
    tipCurl.drape+=(low-tipCurl.drape)*(1-exp(-5*dt));
  }
  // Lift starts at the hip, with a separate spring for forward motion.
  const pitch=held.length ? held[0].grip.depth+.075*held[0].force :
    -.49+(.84-.11*narrow)*sin(goal/(1-.135*narrow))**2+
    (smallMotion ? .012 : .067)*(1-m.sleep)*sin(time*1.89)-.33*m.sleep;
  const steps=max(1,Math.ceil(dt*120)),h=dt/steps;
  for(let j=0;j<steps;j++){
    const k=held.length?385:105+95*happy;
    swing.velocity+=((goal-swing.angle)*k-(held.length?33:16+6*happy)*swing.velocity)*h;
    swing.angle+=swing.velocity*h;
    swing.lift+=((pitch-swing.depth)*126-swing.lift*18)*h;
    swing.depth+=h*swing.lift;
    flexTail(h,happy,held);
    flexTip(h,held);
  }
  poseTail(held,dt);
}

// Integrate unit tangents in 3D before projecting. Foreshortening follows
// from the turn in space, not a change in the length of the relaxed tail.
function poseTail(held,dt){
  const narrow=narrowView();
  const curl=(1.25-.75*tipCurl.drape)*sin(swing.angle);
  const reach=1.095+.102*clamp(oy/scale/200-1)*narrow;
  const arc=.58+.49*sin(swing.angle)**2;
  const steps=max(1,Math.ceil(dt*120)),h=dt/steps;
  let x=0,y=0,z=0;
  const last=Math.ceil((tailBase+tailMargin)/stepSize);
  const blend=1-exp(-dt*14);
  for(let i=-baseIndex;i<=last;i++){
    const v=tailBase-i*stepSize,s=clamp((tailBase-v)/tailLength);
    const a=sections[i+baseIndex]??={width:1,stretch:1,drift:0,oval:1};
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
    // Interpolate the delayed joint angles along the fur. Bound curvature
    // so a fast reversal cannot fold the thick coat back through itself.
    const f=s*(joints.length-1),j=min(Math.floor(f),joints.length-2);
    const p=joints[j],q=joints[j+1],t=f-j;
    const angle=p.angle+(q.angle-p.angle)*t,trail=angle-swing.angle;
    // Gravity lets the extended end sag slightly as the base lifts.
    const sag=.105*sin(angle);
    // Straighten the outer tangents towards vertical for the first little lift.
    const lift=tipCurl.lift*ease(.38,.88,s);
    const bend=tipCurl.bend*ease(.57,.98,s);
    const yaw=(swing.angle+.69*Math.tanh(trail/.69)-(curl-sag)*s*s+bend)*(1-.48*lift);
    const pitch=(p.depth+(q.depth-p.depth)*t+arc*(s-.5))*(1-.61*lift);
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
    // Leave the driving spine intact. The filling follows in world space,
    // so it can keep travelling after the tail has reversed direction.
    if(!a.mass||!dt)a.mass={x,y,z,vx:0,vy:0,vz:0};
    const mass=a.mass;
    const freq=22-13*s;
    for(let j=0;j<steps;j++){
      const k=h*freq;
      mass.vx+=k*(freq*(x-mass.x)-1.24*mass.vx);
      mass.vy+=k*(freq*(y-mass.y)-1.24*mass.vy);
      mass.vz+=k*(freq*(z-mass.z)-1.24*mass.vz);
      mass.x+=h*mass.vx; mass.y+=h*mass.vy; mass.z+=h*mass.vz;
    }
    const dx=mass.x-x,dy=mass.y-y,dz=mass.z-z;
    const mobility=smallMotion ? .14 : 1;
    const limit=16+79*s,weight=mobility*s*(1.52-.64*s);
    const lag=weight/sqrt(1+(dx*dx+dy*dy+dz*dz)/(limit*limit));
    const speed2=mass.vx**2+mass.vy**2+mass.vz**2;
    const speed=mobility*speed2/(speed2+550**2);
    // The moving coat draws out slightly, then settles lower at the end.
    const drop=s*s*(17+30*sin(swing.angle)**2)*(1-.63*speed)*(1-.8*lift);
    const draw=15*speed*s;
    a.wx=x+dx*lag+draw*a.tx;
    a.wy=y+dy*lag+draw*a.ty+drop;
    a.z=z+dz*lag+draw*a.tz;
    a.coreX=x; a.coreY=y; a.coreZ=z;
  }
  projectCoat(dt);
}

// Tilt the cross-sections with the filling, not with the rigid centreline.
// Use the same deformed positions for rendering, picking and attached effects.
function projectCoat(dt){
  const {distance,rise}=camera,projection=tailAspect();
  const flatWidth=plume ? 1 : 1.06-.04*narrowView();
  for(let i=0;i<sections.length;i++){
    // Measure over a short span so an individual joint cannot crease the fur.
    const a=sections[i],l=sections[max(0,i-6)],r=sections[min(i+6,sections.length-1)];
    const s=clamp((i-baseIndex)*stepSize/tailLength);
    const x=a.wx,y=a.wy,z=a.z;
    const ux=r.wx-l.wx,uy=r.wy-l.wy,uz=r.z-l.z;
    const len=hypot(ux,uy,uz)||1;
    a.tx=ux/len;a.ty=uy/len;a.tz=uz/len;
    // Spread a compressed slice and narrow a stretched one. Preserve the
    // cross-section area when rounding out towards the camera.
    const rest=hypot(r.coreX-l.coreX,r.coreY-l.coreY,r.coreZ-l.coreZ);
    const squash=clamp(sqrt(rest/len),.93,1.07);
    const lateral=(a.mass.vy*a.tx-a.mass.vx*a.ty)/max(.2,hypot(a.tx,a.ty));
    const slip=(smallMotion ? .1 : 1)*Math.tanh(lateral/510);
    const lowerEdge=y+sqrt(max(0,1-a.ty*a.ty))*(60+145*ease(.055,.59,s));
    const nearFloor=ease(-45,120,lowerEdge)*ease(.04,.45,s);
    const response=1-exp(-dt*(17-9*s));
    a.drift+=(slip-a.drift)*response;
    const oval=1+.062*a.drift**2-.085*nearFloor;
    a.oval+=(oval-a.oval)*response;
    a.bulk=a.width*squash;
    const size=distance/(distance-z);
    a.size=size;
    a.x=hip.x+projection*size*x;
    a.y=hip.y-rise+size*(y+rise);
    // Project the tangent as well, so that the fur wraps across the bend.
    const dx=a.tx+x*a.tz/(distance-z);
    const dy=a.ty+(y+rise)*a.tz/(distance-z);
    const radius=flatWidth*a.bulk*a.oval*size/hypot(dx,dy);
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

// Keep the original 2D coat for browsers with WebGL disabled or lost.
const tailMargin=66;
let plume=null;
function prepareTail(){
  try{plume=makePlume()}
  catch(error){console.warn('Using Canvas tail:',error)}
  if(!plume)flatTailCoat();
}
function flatTailCoat(){
  plume=null;
  makeCoat('tail',352,-tailMargin,608,684,48,.32);
}
function drawTail(c){
  if(plume&&!plume(c))flatTailCoat();
  if(!plume)drawFlatTail(c);
  const middle=tailPoint(axis,235),end=tailPoint(axis,94);
  const ground=hip.y-camera.rise+(565-hip.y+camera.rise)*middle.size;
  const low=clamp(1-(ground-middle.y)/580);
  const softness=1.4-.54*low;
  c.save();
  c.globalCompositeOperation='destination-over';
  spot(c,middle.x*.78+end.x*.22,ground,280*middle.size*softness,47*softness,
    night?`rgba(12,23,59,${low*.52})`:`rgba(52,52,69,${low*.32})`);
  c.restore();
}
function drawFlatTail(c){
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
  const middle=tailPoint(axis,235);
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
  c.restore();
}
