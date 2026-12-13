'use strict';
// Portrait views foreshorten the whole tail sideways. Leave extra loft
// around its spine so the silhouette stays round when it swings behind the ears.
const plumeLoft=()=>1+.13*narrowView();
const sideRoom=()=>min(775,W/(2*scale));
const headRoom=()=>min(780,hip.y+oy/scale);

// A swept undercoat and rooted guard hairs, rendered into the game's 2D canvas.
// The axes in each local section are side, front and the spine tangent.
function makePlume(){
  const canvas=sheet(1,1);
  const gl=canvas.getContext('webgl2',{alpha:true,depth:true,antialias:true});
  if(!gl)return null;
  const stride=3,spacing=stride*stepSize;
  const vertex=`#version 300 es
  precision highp float;
  layout(location=0) in vec4 root;
  layout(location=1) in vec4 strand;
  layout(location=2) in vec4 surface;
  uniform vec4 spine[96];
  uniform vec3 lens;
  uniform vec2 room;
  uniform float night;
  uniform bool skin;
  uniform bool downLayer;
  out vec3 tint;
  out vec2 fiber;
  vec3 project(vec3 p){
    float zoom=lens.x/(lens.x-p.z);
    return vec3(p.x*zoom*lens.z,(p.y+lens.y)*zoom-lens.y,-p.z);
  }
  void main(){
    int i=3*int(root.w);
    float f=fract(root.w);
    vec4 center=mix(spine[i],spine[i+3],f);
    vec4 tangent=mix(spine[i+1],spine[i+4],f);
    vec4 sideAxis=mix(spine[i+2],spine[i+5],f);
    vec3 t=normalize(tangent.xyz);
    vec3 b=normalize(sideAxis.xyz);
    vec3 scale=vec3(tangent.w,1./tangent.w,1.);
    mat3 frame=mat3(b,normalize(cross(t,b)),t);
    vec3 normal=normalize(frame*(surface.xyz/scale));
    vec3 p=center.xyz+frame*(vec3(root.xy,0.)*scale)*center.w;
    vec3 delta=frame*(strand.xyz*scale);
    float flow=smoothstep(3.,29.,root.w)*smoothstep(45.,99.,length(delta));
    // The guard hairs follow local motion more loosely than the down.
    float trailing=sideAxis.w*(downLayer?12.:29.);
    vec3 drag=-flow*(b*trailing+normal*(.21*trailing*dot(normal,b)));
    float u=0., side=0.;
    if(!skin){
      u=float(gl_VertexID/2)/5.;
      side=gl_VertexID==10?0.:((gl_VertexID%2==0)?1.:-1.);
    }
    // Arch the guard hairs above the down, bending neighbouring locks together.
    vec3 curl=root.z*cross(t,normal);
    vec3 arch=normal*(61.+12.*flow)+curl+vec3(0.,-12.,0.);
    vec3 droop=drag+vec3(0.,flow*(10.+8.*normal.y),0.);
    vec3 world=p+u*delta+u*(1.-u)*arch+u*u*droop;
    fiber=vec2(side,(skin||downLayer) ? -1. : u);
    normal=normalize(normal+.003*curl+.09*flow*t);
    vec3 q=project(world);
    if(!skin){
      vec2 d=project(world+delta+(1.-2.*u)*arch+2.*u*droop).xy-project(world).xy;
      q.xy+=side*vec2(-d.y,d.x)*inversesqrt(.01+dot(d,d))*strand.w*(1.-.52*u)*lens.x/(lens.x-world.z);
    }
    // The nap settles against the floor and eases in near the viewport edge.
    vec2 extra=max(vec2(0.),vec2(abs(q.x),-q.y)-room*.73);
    vec2 bend=extra/(room*.27);
    q.xy+=vec2(sign(q.x),-1.)*extra*(inversesqrt(1.+bend*bend)-1.);
    float down=max(0.,q.y-20.);
    q.y+=down*(inversesqrt(1.+down*down/(122.*122.))-1.);
    gl_Position=vec4(q.x/780.,-(q.y+316.)/472.,q.z/1000.,1.);
    vec3 view=normalize(vec3(0.,-lens.y,lens.x)-world);
    vec3 sun=normalize(vec3(-.49,-.87,.25));
    float facing=max(0.,dot(normal,view));
    float diffuse=max(0.,dot(normal,sun)*.82+.18);
    float rim=pow(max(0.,1.-facing),3.);
    float sheen=pow(max(0.,dot(normal,normalize(sun+view))),5.);
    float bounce=max(0.,normal.x*.84+normal.y*.55);
    float shade=.52+.48*smoothstep(104.,356.,length(q.xy*vec2(1.,.64)));
    shade*=.65+.35*smoothstep(145.,290.,length(q.xy+vec2(12.,197.)));
    float value=12.+37.*diffuse+26.*sheen+rim*(30.+14.*diffuse)+bounce*11.;
    float silk=1.-abs(dot(normalize(delta+normal+drag),normalize(sun+view)));
    value+=9.*silk*silk*flow*diffuse;
    value*=surface.w*(skin ? .46 : (.61+.54*u));
    value*=shade*(.74+.26*smoothstep(-315.,166.,world.z));
    tint=(vec3(value)+vec3(.6,1.1,7.+.12*value)+rim*vec3(2.,1.,4.))/255.;
    tint*=mix(vec3(1.),vec3(.72,.75,.96),night);
  }`;
  const fragment=`#version 300 es
  precision mediump float;
  in vec3 tint;
  in vec2 fiber;
  out vec4 color;
  void main(){
    // Feather the edges and ends of each guard hair only.
    float fade=1.-smoothstep(.32,.99,fiber.y);
    float a=fiber.y<0. ? 1. : (1.-smoothstep(.035,1.,abs(fiber.x)))*(.048+.56*fade);
    color=vec4(tint*a,a);
  }`;
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const loc=name=>gl.getUniformLocation(program,name);
  const room=loc('room');
  const spine=loc('spine[0]'),lens=loc('lens'),nightLoc=loc('night'),skin=loc('skin');
  const data=new Float32Array(96*4);
  const rand=random(729);
  // Static local coordinates keep every hair on the same patch of skin.
  // Only the joint frames are uploaded on subsequent draws.
  // Store the dense undercoat first, then the translucent guard hairs.
  const downCount=33500,guardCount=19500,count=downCount+guardCount;
  const records=new Float32Array((count+64*48*6)*12);
  let cursor=0;
  // Rounded cap, wide haunch, narrow root. The profile derivative tilts
  // each follicle out of the skin and around the ends of the bulb.
  function follicle(s,phi,hair=false,lock=0,long=false){
    const a=cos(phi),b=sin(phi),u=(s-.54)/.41;
    const r=s<.54 ? 48+100*ease(-.08,.54,s) : 148*sqrt(max(0,1-u*u));
    const slope=s<.54 ? 600*(s+.08)*(.54-s)/(.62**3*600)
      : -148*u/(.41*600*sqrt(max(.001,1-u*u)));
    const nr=1/sqrt(1+slope*slope),nt=-slope*nr;
    const wave=sin(5*phi+9*s+1.3*sin(3*phi-6*s));
    const wave2=cos(8*phi-10*s+1.25*wave);
    const crown=ease(.71,.94,s);
    const radial=r+(hair?3*lock+3*wave:0);
    records[cursor++]=a*radial;
    records[cursor++]=b*radial;
    records[cursor++]=hair ? -37*wave+26*wave2+18*lock : 0;
    records[cursor++]=s*tailLength/spacing;
    let dx=0,dy=0,dz=0,width=0,tone=1;
    if(hair){
      const size=rand();
      const length=(long?59:43)*(.70+.48*rand())*(1+.10*lock+.071*wave2);
      const lift=(long?68:53)*(1+.18*(size-.5)+.064*lock+.07*wave2);
      const forward=length*(1-.76*max(0,nt));
      const spread=lift*nr-forward*nt;
      const fan=(rand()-.5)*24+21*wave+10*wave2+9*lock;
      const tuft=long?1:.58;
      dx=a*spread-b*fan*tuft-21*crown*tuft;
      dy=b*spread+a*fan*tuft+10*crown*tuft;
      dz=lift*nt+forward*nr+length*(.28+.14*crown);
      width=(long ? 1.08 : .88)+rand()**2*1.22;
      tone=1.02+.129*lock+.096*wave2+.028*wave+.27*(rand()+rand()-1)+(rand()<.025 ? .28 : 0);
    }
    records[cursor++]=dx;records[cursor++]=dy;records[cursor++]=dz;records[cursor++]=width;
    records[cursor++]=a*nr;records[cursor++]=b*nr;records[cursor++]=nt;records[cursor++]=tone;
  }
  // The triangles and instanced hairs use the same moving reference frame.
  for(let j=0;j<48;j++)for(let i=0;i<64;i++){
    const s=j*.95/48,h=(j+1)*.95/48,a=i*tau/64,b=(i+1)*tau/64;
    follicle(s,a);follicle(s,b);follicle(h,a);
    follicle(h,a);follicle(s,b);follicle(h,b);
  }
  const vertices=cursor/12;
  for(let i=0;i<count;i++){
    const s=.9499*pow(rand(),.69),phi=tau*rand();
    const lock=.42*sin(phi*16+s*11)+.34*cos(phi*25-s*22)+.35*sin(phi*42+s*41)+.25*cos(78*phi-49*s);
    follicle(s,phi,true,lock,i>=downCount);
  }
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,records,gl.STATIC_DRAW);
  function attributes(start,divisor){
    const vao=gl.createVertexArray();
    gl.bindVertexArray(vao);
    for(let i=0;i<3;i++){
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,48*start+i*16);
      gl.vertexAttribDivisor(i,divisor);
    }
    return vao;
  }
  const core=attributes(0,0),coat=attributes(vertices,1),veil=attributes(vertices+downCount,1);
  const downLayer=loc('downLayer');
  gl.enable(gl.DEPTH_TEST);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  return c=>{
    if(gl.isContextLost())return false;
    const res=clamp(scale*dpr,.62,1.52);
    if(canvas.width!==Math.ceil(1560*res)){
      canvas.width=Math.ceil(1560*res);
      canvas.height=Math.ceil(944*res);
    }
    const loft=plumeLoft();
    for(let i=0;i<32;i++){
      const a=sections[baseIndex+stride*i],k=i*12,r=hypot(a.tx,a.ty);
      data[k]=a.wx;data[k+1]=a.wy;data[k+2]=a.z;data[k+3]=a.bulk*loft;
      data[k+4]=a.tx;data[k+5]=a.ty;data[k+6]=a.tz;data[k+7]=a.oval;
      data[k+8]=-a.ty/r;data[k+9]=a.tx/r;data[k+11]=a.drift;
    }
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform4fv(spine,data);
    gl.uniform2f(room,sideRoom(),headRoom());
    gl.uniform3f(lens,camera.distance,camera.rise,tailAspect());
    gl.uniform1f(nightLoc,night?1:0);
    gl.bindVertexArray(core);gl.uniform1i(skin,1);
    gl.drawArrays(gl.TRIANGLES,0,vertices);
    gl.bindVertexArray(coat);gl.uniform1i(skin,0);
    gl.uniform1i(downLayer,1);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,11,downCount);
    gl.bindVertexArray(veil);gl.uniform1i(downLayer,0);
    // Test against the dense layer, but let wisps overlap one another.
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,11,guardCount);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    c.drawImage(canvas,hip.x-780,hip.y-788,1560,944);
    return true;
  };
}
// Invert the edge and floor compression above before testing the camera ray.
function unrollFur(d,limit,start=.73*limit){
  if(d<=start)return d;
  const f=(d-start)/(limit-start);
  return start+(d-start)/sqrt(max(.001,1-f*f));
}

// Approximate the curved coat with overlapping balls, closer together at the cap.
function touchesPlume(x,y){
  const dx=Math.sign(x-hip.x)*unrollFur(abs(x-hip.x),sideRoom())/tailAspect();
  const dy=camera.rise+(y>hip.y ? unrollFur(y-hip.y,142,20) : -unrollFur(hip.y-y,headRoom()));
  const dz=-camera.distance;
  const inv=1/(dx*dx+dy*dy+dz*dz);
  // Only the skin expands in portrait mode. The down and tip keep their length.
  const extra=148*(plumeLoft()-1);
  // Include wispy ends beyond the opaque undercoat, especially on narrow screens.
  const fringe=8+2*narrowView();
  for(let i=0;i<25;i++){
    const p=sections[baseIndex+3*i],s=i*3*stepSize/tailLength;
    const r=s<.57 ? 60+(154+extra)*ease(.055,.59,s) :
      66+(148+extra)*sqrt(max(0,1-((s-.57)/(.294-.001*extra))**2));
    const a=p.wx,b=p.wy+camera.rise,c=p.z-camera.distance;
    const t=(a*dx+b*dy+c*dz)*inv;
    if((a-t*dx)**2+(b-t*dy)**2+(c-t*dz)**2<((r*p.oval+fringe)*(.45+.55*p.bulk))**2)return true;
  }
  return false;
}
