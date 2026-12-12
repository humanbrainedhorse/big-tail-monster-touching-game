'use strict';
const $ = id => document.getElementById(id);
const {sin,cos,PI,abs,sqrt,hypot,min,max,exp,pow} = Math, tau=PI*2;
const clamp=(a,l=0,h=1)=>max(l,min(a,h));
function random(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}
function sheet(w,h){
  const c=document.createElement('canvas');
  c.width=Math.ceil(w); c.height=Math.ceil(h);
  return c;
}
function oval(c,x,y,w,h,color,a=0){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,a,0,tau);c.fill();
}
function line(c,d,color,n=0){
  const path=typeof d==='string'?new Path2D(d):d;
  if(n){c.lineWidth=n;c.strokeStyle=color;c.stroke(path)}
  else{c.fillStyle=color;c.fill(path)}
}
function stops(g,colors){
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));return g;
}
const wash=(c,y,h,...colors)=>stops(c.createLinearGradient(0,y,0,y+h),colors);
const glow=(c,x,y,r,...colors)=>stops(c.createRadialGradient(x,y,0,x,y,r),colors);
function spot(c,x,y,w,h,color){
  c.save();c.translate(x,y);c.scale(w,h);oval(c,0,0,1,1,glow(c,0,0,1,color,'transparent'));c.restore();
}
function flash(c,x,y,r,color){
  c.save();c.translate(x,y);c.scale(r,r);
  line(c,'M0 -1.3 Q.12 -.14 .91 0 Q.12 .12 0 1.3 Q-.13 .14 -.91 0 Q-.13 -.16 0 -1.3',color);c.restore();
}
function meadow(c,W,H,night){
  c.fillStyle=night?'#485887':'#FFF9E1';
  c.fillRect(0,0,W,H);
  if(!night)return;
  const rise=min(H*.085,W*.105);
  const crest=H*.64-rise*.45;
  const radius=(W*W/4+rise*rise)/(2*rise);
  const angle=Math.asin(W/(2*radius));
  c.fillStyle='#45646b';
  c.beginPath();
  c.arc(W/2,crest+radius,radius,-PI/2-angle,-PI/2+angle);
  c.lineTo(W,H);
  c.lineTo(0,H);
  c.closePath();
  c.fill();
}
