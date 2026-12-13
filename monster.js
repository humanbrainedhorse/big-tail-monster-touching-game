'use strict';
// Layer coordinates are local to the joints. Cache the undercoat and curved guard hairs.
const pelt={};
const outline={
  tail:'M617 562 C590 465 465 407 464 235 C464 89 568 41 656 10 C744 41 848 89 848 235 C847 407 722 465 695 562Z',
  head:'M-179 10 C-173 -97 -99 -138 0 -138 C102 -138 176 -92 179 13 C193 104 111 129 0 129 C-108 129 -197 96 -179 10Z',
  ear:'M-33 42 C-57 37 -53 0 -51 -34 C-49 -70 -43 -110 -31 -119 C-13 -121 39 -65 60 -25 L46 18Z',
  body:'M-164 13 C-169 -96 -88 -167 0 -166 C93 -166 163 -88 165 16 C168 103 99 139 0 139 C-96 139 -168 93 -164 13Z',
  foot:'M-55 7 C-58 -36 -33 -63 0 -63 C34 -63 55 -35 55 6 C55 42 30 58 0 58 C-34 58 -55 38 -55 7Z',
  arm:'M-41 1 C-41 -34 -21 -60 0 -60 C25 -60 42 -35 42 -1 C42 37 24 56 0 56 C-24 56 -41 39 -41 1Z'
};
// Inside the ear the coat gets shorter and changes colour, with no solid pink edge.
function earNap(c,rand){
  const count=15500;
  for(let i=0;i<count;i++){
    const y=-102+i*88/count,x=-47+rand()*86;
    const left=x+40-.0026*(y+40)**2;
    const right=30+(y+38)*1.04-.0027*(y+38)*(y+98)-x;
    const base=-y-32-x*.24;
    const rim=min(left,right,base);
    if(rim< -6)continue;
    const tuft=sin(x*.53-y*.28)+.5*cos(x*.97+y*.33);
    const depth=rim+tuft*1.3+(rand()-.5)*5;
    const rose=clamp((depth+3)/12);
    const light=exp(-(((x+18)/26)**2+((y+63)/28)**2));
    const shade=36+tuft*3+(rand()+rand()-1)*22;
    c.fillStyle=`rgb(${shade+rose*(92+79*light)},${shade+2+rose*(33+58*light)},${shade+14+rose*(45+42*light)})`;
    const length=(4+rand()*7)*(1.32-.57*rose);
    const dx=length*((-30-x)*.017+.13*tuft+(rand()-.5)*.48);
    const dy=-length*(.72+rand()*.35);
    const width=.22+rand()**2*.81;
    c.beginPath();
    c.moveTo(x-width,y);
    c.quadraticCurveTo(x+dx*.67-width,y+dy*.6,x+dx,y+dy);
    c.quadraticCurveTo(x+dx*.67+width,y+dy*.6,x+width,y);
    c.fill();
  }
}

// Paint the soft skin first. The surrounding coat will grow over its margins.
function pawPads(c,rand){
  const pads=new Path2D();
  function pad(path,x,y,rx,ry,angle){
    const transform=new DOMMatrix().translate(x,y).rotate(angle*180/PI);
    pads.addPath(path,transform);
    c.save();c.translate(x,y);c.rotate(angle);
    line(c,path,'#110f1c',5);
    c.clip(path);
    c.save();c.scale(rx,ry);
    c.fillStyle=glow(c,-.25,-.49,1.62,'#ffb6a6','#e99091','#9d5269');
    c.fillRect(-2,-2,4,4);
    spot(c,-.25,-.42,.74,.43,'#fff1ce42');
    c.restore();
    for(let j=0;j<rx*ry*3;j++){
      const px=(rand()*2-1)*rx,py=(rand()*2-1)*ry;
      oval(c,px,py,.15+rand()*.29,.13+rand()*.23,rand()<.5?'#612f471c':'#fff5ce24');
    }
    for(let j=1;j<=12;j++)line(c,path,'#3c13250c',j*ry*.05);
    c.restore();
  }
  pad(new Path2D('M-28 6C-26 -4 -15 -17 -6 -19Q7 -24 21 -9C34 5 29 20 16 19Q0 15 -15 19Q-31 19 -28 6'),0,12,29,21,0);
  const toe=new Path2D();
  toe.ellipse(0,0,9.6,12.5,0,0,tau);
  for(let i=-1;i<=1;i++)pad(toe,23*i,-28+abs(i)*9,9.6,12.5,i*.48);
  return pads;
}
function padFringe(c,pads,rand){
  c.save();
  // Sample in paw coordinates, independent of the cached texture resolution.
  const hit=sheet(1,1).getContext('2d');
  hit.lineWidth=7;
  for(let i=0;i<16000;i++){
    const x=rand()*82-41,y=rand()*90-48;
    if(!hit.isPointInStroke(pads,x,y)||hit.isPointInPath(pads,x,y))continue;
    const angle=Math.atan2(y+20,x)+(rand()-.5)*2.6+(rand()<.4?PI:0);
    const length=1+rand()*3.4;
    c.beginPath();c.moveTo(x,y);
    c.lineTo(x+cos(angle)*length,y+sin(angle)*length);
    c.lineWidth=.17+rand()*.39;
    c.strokeStyle=rand()<.7?'#191925ca':'#39394ace';
    c.stroke();
  }
  c.restore();
}
function makeCoat(name,x0,y0,w,h,len,density){
  const res=name==='ear'||name==='foot'?3:1.65,img=sheet(w*res,h*res),c=img.getContext('2d');
  const rand=random(947+w),path=new Path2D(outline[name]);
  const mask=sheet(w,h).getContext('2d');
  mask.translate(-x0,-y0);line(mask,path,'black');
  const alpha=mask.getImageData(0,0,w,h).data;
  c.scale(res,res);c.translate(-x0,-y0);
  const tail=name==='tail',head=name==='head',body=name==='body',ear=name==='ear';
  const radius=tail?205:w*.41;
  line(c,path,wash(c,y0,h,'#535467','#292934','#161722'));
  const pads=name==='foot'?pawPads(c,random(28)):null;
  // Draw from the silhouette towards the parting, with coherent bends shared by nearby strands.
  const hairs=[];
  for(let i=0;i<w*h*density;i++){
    let x=rand()*w,y=rand()*h;
    if(!alpha[(Math.floor(y)*w+Math.floor(x))*4+3])continue;
    x+=x0;y+=y0;
    if(pads&&mask.isPointInPath(pads,x-x0,y-y0))continue;
    let X=x/radius,Y=(y+(head?48:20))/(h*.41);
    if(tail){X=(x-656)/181;Y=(y-273)/259}
    if(ear){X=(x+20)/50;Y=(y+64)/80}
    const dist=hypot(X,Y);
    hairs.push({x,y,X,Y,dist,order:(tail?-y/195+.65*X*X:dist)+rand()*.12});
  }
  hairs.sort((a,b)=>b.order-a.order);
  const shades=Array.from({length:140},(_,i)=>`rgb(${i},${i+1},${i+9+Math.floor(i*.115)})`);
  for(const {x,y,X,Y,dist} of hairs){
    let theta=Math.atan2(Y+.28,X);
    if(ear)theta=Math.atan2(-.6+Y*.38,X-.12);
    if(tail)theta=-PI/2+X*(.57+1.25*Y)+.12*sin(Y*8+X*3);
    const curl=sin(x*.073+y*.041)+cos(y*.096-x*.059)+.6*sin(x*.137+y*.047);
    theta+=(tail?.065:.102)*curl+(rand()-.5)*(tail?.42:.59);
    let length=len*(.42+rand()*.68)*clamp(.6+dist*.48,.64,1.25);
    // Let the outer ear fur fan into the cheek as the rounded base tucks behind it.
    if(ear&&x< -20){
      const root=clamp((y+57)/62);
      theta-=.47*root;
      length*=1-.49*root;
    }
    if(pads&&mask.isPointInPath(pads,x-x0+length*cos(theta),y-y0+length*sin(theta)))length*=.25;
    const dx=cos(theta)*length,dy=sin(theta)*length;
    const bend=(rand()-.48)*.28+curl*.042;
    let v=28+18*max(0,-Y)-5*X-5*Y-6*dist+16*pow(clamp(dist),9);
    if(head)v=24+17*max(0,-Y)-5*Y+24*pow(clamp(dist*.81),8)-4*X;
    if(body)v=22+33*exp(-2.3*(X*X+(Y-.45)**2))-8*Y+7*dist;
    if(tail)v=32-20*Y+13*pow(clamp(dist*.96),8)+6*sin(5*X+3*Y*Y)+6*cos(X*8-Y*Y*5+Y);
    if(head&&X>.35)v+=24*pow(clamp(dist*.82),6);
    if(ear)v=39-12*Y+6*X;
    v+=curl*2+(rand()+rand()-1)*(tail?18:15);
    if(rand()<.035)v+=rand()*35;
    const thick=(.36+rand()**2*1.73)*(tail ? 1.09 : pads ? .73 : 1);
    const nx=dy/length*thick,ny=-dx/length*thick;
    c.fillStyle=shades[clamp(Math.round(v),14,139)];
    c.beginPath();c.moveTo(x-dx*.36,y-dy*.36);
    c.quadraticCurveTo(x+dx*.25-dy*bend-nx*1.42,y+dy*.25+dx*bend-ny*1.42,x+dx,y+dy);
    c.quadraticCurveTo(x+dx*.25-dy*bend+nx*1.24,y+dy*.25+dx*bend+ny*1.24,x-dx*.36,y-dy*.36);c.fill();
  }
  c.globalCompositeOperation='source-atop';
  if(head){
    spot(c,0,23,175,114,'#12131fe8');
    spot(c,-55,-116,148,92,'#9994bd32');
  }
  if(tail){
    spot(c,656,480,326,344,'#090818ef');
    spot(c,672,79,198,82,'#ffecd21a');
  }
  if(body)spot(c,-10,-87,213,125,'#080915ed');
  c.globalCompositeOperation='source-over';
  if(ear)earNap(c,rand);
  if(pads)padFringe(c,pads,rand);
  pelt[name]={img,x0,y0,w,h,path};
  if(head){
    // Cache fur coverage beyond the outline for hits where the cheeks cover the arms.
    mask.drawImage(img,x0,y0,w,h);
    pelt.head.coverage=mask.getImageData(0,0,w,h).data;
  }
}
function coats(){
  makeCoat('body',-199,-196,400,370,19,.43);
  prepareTail();
  makeCoat('ear',-80,-147,173,200,16,.48);
  makeCoat('head',-224,-178,448,354,23,.47);
  makeCoat('arm',-66,-87,132,167,13,.46);
  makeCoat('foot',-78,-90,156,178,12,.5);
}
function layer(c,name,x=0,y=0,a=0,sx=1,sy=1){
  const p=pelt[name];c.save();c.translate(x,y);c.rotate(a);c.scale(sx,sy);
  c.drawImage(p.img,p.x0,p.y0,p.w,p.h);c.restore();
}
function eye(c,m,side){
  const {eyes,joy,lookX,lookY,sleep,laugh}=m;
  const cool=1-m.roundEyes;
  const r=30,open=clamp(eyes+.035*side*joy);
  c.translate(lookX*4,lookY*3-6*cool);
  if(open<=.22){
    const drowsy=sleep>.48||m.yawn>.15;
    const curve=drowsy?22:-(22+9*laugh)*(1-m.cool);
    const d=`M-23 4Q0 ${4+curve} 23 4`;
    line(c,d,'#12111a',10);line(c,d,drowsy?'#c3bcca':'#fff4dd',5);
    return;
  }
  // Only the rare greeting lifts the upper lid and reveals the round pupil.
  c.rotate(side*(-.21*cool+.23*m.missing));
  c.scale(1,(.025+.975*open)*(1-.26*cool));
  const lid=-38+39*cool;
  c.beginPath();
  c.moveTo(-40,lid);c.quadraticCurveTo(0,lid-6,40,lid);
  c.lineTo(40,42);c.lineTo(-40,42);c.closePath();c.clip();
  oval(c,0,1,r+2,r+3,'#16131b');
  oval(c,0,1,r,r+1,wash(c,-r,r*2,'#05050a','#08070b','#4c3431'));
  c.globalAlpha=cool;
  oval(c,0,1,r,r+1,wash(c,0,r,'#93572c','#f0ae51','#ffdf86'));
  c.globalAlpha=1;
  oval(c,lookX*4*cool,-2+cool*2,r*(.88-.47*cool),r*(.89-.17*cool),'#07070b');
  const light=9-5*cool;
  oval(c,-8+cool*3,-10+18*cool,light,light+.3,'#fffef7');
  oval(c,9,3,4.2*(1-cool),4.2*(1-cool),'#fffef7');
  oval(c,2,20,8,2,'#ebac7477',-.15);
}
function face(c,t,m){
  const {joy,lookX,lookY,press,laugh,eat,sleep}=m;
  c.lineJoin=c.lineCap='round';
  for(let side of [-1,1]){
    c.save();c.translate(77*side,14);
    c.save();c.translate(32*side,36);
    c.globalAlpha=m.blush;
    spot(c,0,0,41+joy*4,23+joy*7,'#ff838bbb');
    oval(c,0,1,22,9,'#ff918b65');
    for(let k=-1;k<=1;k++)line(c,`M${k*10-1.5} 4l3.5 -6`,'#ffaba4',2.6);
    c.restore();
    eye(c,m,side);
    c.restore();
  }
  c.save();c.translate(lookX*4,lookY*4+37);
  let size=clamp(.3+.24*joy+.63*laugh+eat*.72-.4*sleep-.22*press);
  const opening=ease(.01,.18,m.yawn);
  if(opening>0){
    c.globalAlpha=opening;
    const open=m.yawn;
    oval(c,0,15+3*open,8+9*open,6+17*open,'#fff1df');
    oval(c,0,15+3*open,6+8*open,4+16*open,wash(c,0,40,'#080813','#392338'));
  }
  c.globalAlpha=1-opening;
  if(m.boop>.35||sleep>.64){
    oval(c,0,16,7+m.boop*3,7+m.boop*7+sin(t*2)*2,'#0e0a12');
    oval(c,0,19,4,3,'#c4787a');
  }else{
    c.scale(1-.1*m.missing,1-.42*m.cool-.43*m.missing);
    c.rotate(-.095*m.cool);
    c.save();c.translate(0,6);c.scale(1,size+.16);
    line(c,'M-19 0 Q-15 33 0 33Q16 33 19 0Z','#100d17');
    c.restore();
    line(c,'M-26 7Q-21 30 -14 10M14 10Q21 30 26 7','#fffaeb');
    const corner=1+8*m.missing;
    line(c,`M-31 ${corner}Q-24 17 -9 9Q-3 6 0 2Q4 8 11 10Q24 15 31 ${corner}`,'#fff6e6',4.5+1.5*m.cool);
  }
  c.restore();
}
// Short velvet on a rounded surface. Cache the lit coat, including the
// grazing hairs, so combing does not redraw thousands of strands per frame.
function guestCoat(){
  const img=sheet(384,312),g=img.getContext('2d'),rand=random(912);
  g.scale(4,4);g.translate(48,39);
  oval(g,0,0,40,31,glow(g,-11,-18,46,'#393b46','#15161e','#04050a'));
  for(let i=0;i<11500;i++){
    const a=rand()*tau,r=sqrt(rand()),u=r*cos(a),v=r*sin(a);
    const x=40*u,y=31*v,z=sqrt(1-r*r);
    // A cool key light high on the left and a soft bounce on the right.
    const light=max(0,-.45*u-.82*v+.33*z);
    const rim=pow(1-z,2)*(.8-.38*v+.21*u);
    const value=4+37*light**2+42*rim+10*max(0,u)**3+12*(rand()+rand()-1);
    const flow=Math.atan2(v+.3,u)+.21*sin(x*.31+y*.22)+(rand()-.5)*.84;
    const len=(1.6+3.9*r)*(.48+.65*rand());
    const dx=len*cos(flow),dy=len*sin(flow),w=.13+.53*rand();
    const nx=w*dy/len,ny=-w*dx/len;
    g.fillStyle=`rgb(${value},${value+1},${value+4+value*.11})`;
    g.beginPath();g.moveTo(x,y);
    g.quadraticCurveTo(x+dx*.42-nx,y+dy*.42-ny,x+dx,y+dy);
    g.quadraticCurveTo(x+dx*.42+nx,y+dy*.42+ny,x,y);g.fill();
  }
  return img;
}

function guestEar(){
  const ear=sheet(160,184),g=ear.getContext('2d'),rand=random(321);
  g.scale(4,4);g.translate(18,31);
  const outer=new Path2D('M-16 2 Q-7 -12 13 -25 Q18 -28 17 -9 Q17 3 12 13Z');
  line(g,outer,wash(g,-26,36,'#323441','#151620','#05060b'));
  line(g,'M-7 -3 Q1 -10 12 -19 Q14 -7 9 3Z',glow(g,4,-5,14,'#6f5565','#3b2f43','#100f1b'));
  for(let i=0;i<1600;i++){
    const x=rand()*34-16,y=rand()*32-25;
    if(!g.isPointInPath(outer,(x+18)*4,(y+31)*4))continue;
    const v=clamp(13-y*1.32+rand()*38-22,3,74);
    const dx=(12-x)*.2+rand()*2-1,dy=-1-rand()*4;
    g.fillStyle=`rgba(${v},${v+1},${v+7},.52)`;
    g.beginPath();g.moveTo(x-.42,y);g.lineTo(x+dx,y+dy);g.lineTo(x+.42,y);g.fill();
  }
  return ear;
}

// Cut the parting into the guest's silhouette. The strands showing through
// are the moving tail itself, so they share its lighting and colour.
function guestMask(){
  const mask=sheet(480,400),g=mask.getContext('2d'),rand=random(324);
  const edge=x=>22-32*(x/46)**4+1.1*sin(x*.29)+.7*sin(x*.54);
  const pixels=g.createImageData(mask.width,mask.height);
  for(let i=0;i<mask.width;i++){
    const x=i/4-60,y=edge(x);
    // Widen the vertical transition where the parting climbs the cheeks.
    const fade=6*hypot(1,128*x**3/46**4);
    for(let j=0;j<mask.height;j++){
      pixels.data[4*(j*mask.width+i)+3]=255*ease(-fade,fade,y+60-j/4);
    }
  }
  g.putImageData(pixels,0,0);
  g.scale(4,4);g.translate(60,60);
  // Interleave short cheek fluff and longer, gently curved tufts of tail.
  for(let i=0;i<1200;i++){
    const x=100*rand()-50,y=edge(x),tail=i%3!==0;
    const sign=tail?-1:1,root=y-sign*(2+rand()*5);
    // Shorten the tufts near the eyes and sweep the sides around the face.
    const length=sign*(5+rand()*(tail?9:4))/(1+(x/40)**4);
    const dx=sign*(x*.05+2*sin(x*.26)+rand()*3-1.5);
    const w=.18+rand()*.68;
    g.globalCompositeOperation=tail?'destination-out':'source-over';
    g.globalAlpha=(tail?.22:.12)+rand()*.43;
    g.beginPath();g.moveTo(x-w,root);
    g.quadraticCurveTo(x+dx*.3-w,root+length*.57,x+dx,root+length);
    g.quadraticCurveTo(x+dx*.3+w,root+length*.57,x+w,root);g.fill();
  }
  // Keep the face clear even at the furthest turn.
  g.globalCompositeOperation='source-over';g.globalAlpha=1;
  g.scale(1,.45);
  oval(g,0,-6,40,40,glow(g,0,-6,40,'#000','#000','#000','#0000'));
  return mask;
}

// The little visitor comes up through a parting in the tail. The front
// edge of that parting stays put while the head rises behind it.
let visitor;
function tenant(ctx,t,m){
  const show=m.guest,perch=tailPoint(axis,156-57*show);
  const turn=-.25*clamp((perch.x-hip.x)/350,-1,1)+(smallMotion?0:.06*sin(t*2.4));
  const lift=ease(.08,.95,show),rise=1-lift;
  const nod=smallMotion?0:1.2*sin(t*3.7);
  visitor??={coat:guestCoat(),ear:guestEar(),mask:guestMask(),layer:sheet(480,400)};
  const c=visitor.layer.getContext('2d');
  c.setTransform(4,0,0,4,240,240);
  c.clearRect(-60,-60,120,100);
  c.save();
  c.translate(0,5+rise*66+nod);if(!smallMotion)c.rotate(.045*sin(t*2.6)*lift);
  for(const side of [-1,1]){
    const near=1-side*turn*.26;
    c.save();c.translate(side*24-9*turn,-18);c.scale(side*near,near);
    c.drawImage(visitor.ear,-18,-31,40,46);c.restore();
  }
  c.drawImage(visitor.coat,-48,-39,96,78);

  // Project both luminous eyes and the mouth around the same ellipsoid.
  // The far eye narrows and the ears behind the face drift the other way.
  for(const side of [-1,1]){
    const a=turn+side*.455,x=40*sin(a),z=cos(a);
    c.save();c.translate(x,-7+3*(1-z));c.scale(.83*z,.83);
    spot(c,0,0,16,16,'#050410e6');
    spot(c,0,0,13,14,'#ffeaa339');
    oval(c,0,0,7.2,8.1,glow(c,-2,-3,11,'#ffffff','#fffbd2','#ffc970'));
    c.restore();
  }
  c.save();c.translate(39*sin(turn),4);c.scale(cos(turn),1);
  c.lineCap='round';line(c,'M-5 0Q-2 4 5 0','#fff7cb',2.3);c.restore();
  c.restore();

  c.globalCompositeOperation='destination-in';
  c.drawImage(visitor.mask,-60,-60,120,100);
  c.globalCompositeOperation='source-over';

  ctx.save();ctx.translate(perch.x,perch.y);ctx.rotate(perch.angle*.54);
  ctx.scale(perch.size,perch.size);ctx.globalAlpha=ease(.015,.38,show);
  spot(ctx,0,0,62,42,'#030311b0');
  ctx.drawImage(visitor.layer,-60,-60,120,100);
  ctx.restore();
}
function monster(c,t,m){
  const {joy,laugh,sleep,press,lean,breath,arm,headX,headY,tilt,bump,ear}=m;
  drawTail(c);
  if(m.guest>.01)tenant(c,t,m);
  c.save();c.translate(363+lean,435+press*10+sleep*12+bump*4);
  c.scale(1+press*.07+sleep*.04,1+breath-press*.09-sleep*.08-bump*.03);
  layer(c,'body');
  c.restore();
  for(let s of [-1,1]){
    c.save();c.translate(363+lean+s*(148-press*22-arm*34),406+bump*12+sleep*29-28*arm);
    c.rotate(-s*(.38+press*.36+arm*.8)+laugh*.16*sin(t*21));
    spot(c,-s*10,16,62,78,'#0c0a17cf');layer(c,'arm');c.restore();
  }
  c.save();c.translate(headX,headY);c.rotate(tilt);c.scale(1+.028*m.squish,1-.08*m.squish);
  for(let s of [-1,1]){
    const droop=m.droop*(1-sleep);
    layer(c,'ear',s*120,-72+7*droop,s*(.09-.14*m.cool+.46*m.missing+sleep*.49+.36*droop+arm*.18+ear[s]*.51+.06*sin(t*3+s)*joy),-s,1);
  }
  spot(c,0,93,187,70,'#090813c9');
  layer(c,'head');face(c,t,m);
  c.restore();
  for(let s of [-1,1]){
    c.save();
    c.translate(364+lean*.4+s*(124-press*16),531+sleep*5-press*12+laugh*11*sin(t*18+s*1.5));
    c.rotate(s*(.32+.16*press+.21*sleep)+laugh*.19*cos(t*14));
    spot(c,-s*7,-3,78,87,'#080815ef');layer(c,'foot');c.restore();
  }
}
