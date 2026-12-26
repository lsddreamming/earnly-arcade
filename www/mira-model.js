// Local, articulated WebGL rig. Section measurements match the iPhone model in millimetres.
function createMira(canvas, image) {
  const gl = canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false});
  if (!gl) throw Error('WebGL unavailable');
  const program = gl.createProgram();
  function shader(type, code) {
    const s=gl.createShader(type);
    gl.shaderSource(s,code);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);
  }
  shader(gl.VERTEX_SHADER,`
    attribute vec3 p, normal;
    attribute vec2 tex;
    attribute float mat;
    uniform mat4 joint;
    uniform vec2 unit, expression;
    uniform float smile;
    varying vec3 n;
    varying vec2 uv;
    varying float material;
    void main(){
      vec3 pos=p;
      if(mat>6.5) {
        vec2 eye=vec2((abs(p.x)-32.5)/16.,(p.y-145.5)/11.);
        float lid=exp(-dot(eye*eye,eye*eye))*expression.x;
        pos.y+=lid*(143.5-p.y);
        // Lift and widen the mouth corners, and raise the brows a little.
        vec2 corner=vec2((abs(p.x)-23.)/11.,(p.y-78.)/9.);
        float lift=smile*exp(-dot(corner,corner));
        vec2 brow=vec2((abs(p.x)-32.)/20.,(p.y-162.)/8.);
        pos.x+=sign(p.x)*lift*3.;
        pos.y+=lift*5.+smile*exp(-dot(brow,brow))*2.;
      }
      vec4 q=joint*vec4(pos,1.);
      gl_Position=vec4(q.x*unit.x,(q.y-790.)*unit.y,-q.z*.0009,1.);
      n=mat3(joint)*normal; uv=tex; material=mat;
    }`);
  shader(gl.FRAGMENT_SHADER,`
    precision highp float;
    varying vec3 n;
    varying vec2 uv;
    varying float material;
    uniform sampler2D portrait;
    uniform vec2 gaze, expression;
    void main(){
      vec3 N=normalize(n);
      float rim=pow(max(0.,1.-abs(N.z)),2.);
      float light=max(0.,dot(N,normalize(vec3(-.44,.73,.55))));
      vec3 c=vec3(.065,.49,.99)*(.58+.52*light);
      if(material>6.5) {
        // Slide each iris within its eye. The lids and the skin around stay put.
        vec2 iris=vec2((abs(uv.x-.5)-.152)/.048,(uv.y-.405)/.028);
        float move=1.-smoothstep(.65,1.,length(iris));
        // Speech parts her lips. The face mesh is too coarse for that, so it is
        // done per pixel: x and y are the face's millimetres under this pixel.
        // Her painted mouth sits a little to one side of the face's midline.
        float x=(uv.x-.5)*215.-2.5, y=233.-214.434*uv.y;
        float lip=73.3+.000006*x*x*x*x;
        float gap=expression.y*9.*max(0.,1.-x*x/625.);
        // The lower lip drops as one piece and the chin eases the difference.
        float drop=gap*(1.-smoothstep(10.,40.,lip-gap-y))*step(y,lip-gap*.5);
        c=texture2D(portrait,uv-gaze*move-vec2(0.,drop/214.434)).rgb*(.91+.14*light);
        // Inside: shadow, with the edge of her upper teeth under the top lip.
        float inside=smoothstep(-.6,.6,lip-y)*smoothstep(-.6,.6,y-lip+gap)*min(1.,gap);
        float teeth=(1.-smoothstep(1.8,3.,lip-y))*smoothstep(2.,5.,gap)*(1.-smoothstep(9.,17.,abs(x)));
        c=mix(c,mix(vec3(.02,.07,.2),vec3(.36,.6,.82),teeth),inside);
      }
      else if(material>5.5) c*=1.3;
      else if(material>4.5) c*=1.12;
      else if(material>3.5){
        float flow=uv.x*6.283185+.11*sin(uv.y*38.);
        float fiber=sin(17.*flow)+.6*sin(39.*flow+.3*cos(uv.y*64.));
        c*=.6+.08*fiber;
        c+=vec3(.05,.2,.34)*pow(max(0.,1.-abs(N.y+.18)),4.);
      } else {
        float rib=sin(uv.x*301.59+sin(uv.y*56.));
        float fold=sin(uv.y*72.+1.8*sin(uv.x*18.85+uv.y*21.));
        c*=(material<1.5?.63:.77)+.032*rib+.08*fold+.022*sin(uv.y*870.+rib*.6);
      }
      gl_FragColor=vec4(c+rim*vec3(.26,.68,.87),1.);
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);
  for (const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  const {sin,cos,PI,exp,abs,max,min,sqrt}=Math;
  const parts={}, vertices=[], indices=[];
  const tone={denim:1,knit:2,hair:4,skin:5,trim:6,highlight:6,portrait:7};
  const minus=(a,b)=>a.slice(0,3).map((x,i)=>x-b[i]);
  function mesh(part,material,rows,cols,point,loop=true) {
    const base=vertices.length/9, start=indices.length;
    const lines=Array.from({length:rows+1},(_,r)=>Array.from({length:cols+1},(_,j)=>point(r,j/cols)));
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++) {
      const line=lines[i];
      const [a,b,c]=minus(line[j===cols?(loop?1:j):j+1],line[j===0?(loop?cols-1:0):j-1]);
      const [d,e,f]=minus(lines[min(i+1,rows)][j],lines[max(i-1,0)][j]);
      vertices.push(...line[j],b*f-c*e,c*d-a*f,a*e-b*d,tone[material]);
      if(i && j) {
        const k=base+i*(cols+1)+j, l=k-cols-1;
        indices.push(l-1,l,k-1,l,k,k-1);
      }
    }
    (parts[part]??=[]).push([start*2,indices.length-start]);
  }
  function loft(part,material,sections,fold=0) {
    mesh(part,material,sections.length-1,24,(i,u)=>{
      const [y,w,d,z,x=0]=sections[i], a=2*PI*u;
      const f=1+fold*(sin(5*a+y*.018)+.45*sin(9*a-y*.024));
      return [x+w*f*sin(a),y,z+d*f*cos(a),u,y*.001];
    });
  }
  // Ring tuples are height, half-width, half-depth and forward offset.
  const sections=[[0,62,84,4],[100,70,95,5],[270,75,103,5],[400,74,104,5],[515,73,100,6],[610,73,101,9],[710,71,100,13],[815,66,98,18],[925,61,98,23],[1000,55,95,30],[1080,43,93,43],[1150,29,92,61],[1190,15,88,76],[1202,3,84,81]];
  loft('hips','denim',[[-87,34,46,-25],[-67,126,93,-15],[-40,163,111,-7],[4,178,118,0],[87,165,99,0]],0);
  loft('torso','knit',[[-14,168,124,0],[16,178,131,0],[29,187,139,3],[44,190,140,4],[72,178,128,1],[86,181,133,3],[110,168,121,1],[136,172,125,2],[160,165,120,3],[205,161,119,3],[244,165,125,5],[286,168,129,9],[334,171,133,12],[375,178,131,8],[408,193,114,5],[441,226,98,0],[465,216,94,0],[481,191,88,0],[497,146,79,0],[512,94,71,0],[521,57,55,0]],0.043);
  loft('torso','knit',[[-24,171,123,0],[-17,176,126,0],[12,182,133,0],[20,177,127,0]],0.015);
  loft('torso','knit',[[497,96,77,9],[505,97,79,8],[519,88,72,5],[526,55,54,0]],0);
  loft('torso','highlight',[[516,85,74,4],[519,87,74,4],[522,83,71,4]],0);
  loft('torso','skin',[[505,76,60,0],[535,54,52,0],[570,45,49,2],[601,49,56,4],[621,47,54,4]],0);
  loft('headPivot','skin',[[29,11,18,54],[33,26,34,41],[41,41,50,27],[58,53,67,12],[80,60,72,6],[126,68,76,0],[180,70,78,0],[223,60,70,0]],0);
  loft('headPivot','hair',[[-103,65,22,-87],[-68,101,45,-76],[10,111,60,-69],[96,108,75,-51],[173,99,88,-19],[215,95,93,-6],[247,78,76,3],[266,57,57,1],[276,37,37,1],[281,14,18,3],[282,0.5,0.5,3]],0.03);
  loft('thigh','denim',[[-490,24,29,0],[-473,57,59,3],[-445,74,76,4],[-407,76,82,3],[-375,74,81,2],[-348,79,80,0],[-312,74,77,0],[-220,80,85,0],[-88,91,99,0],[-15,91,101,0],[37,70,72,0]],0.032);
  loft('knee','denim',[[-405,72,71,1],[-399,74,73,1],[-389,72,71,0],[-380,77,73,0],[-360,74,72,0],[-343,66,63,-1],[-317,71,67,-3],[-238,66,68,-6],[-143,72,72,-8],[-68,69,70,-3],[-42,74,76,0],[-17,76,80,0],[20,71,77,0],[56,48,54,0],[70,17,18,0]],0.04);
  loft('ankle','trim',[[-42,51,122,64],[-39,56,128,64],[-20,56,128,64],[-16,55,127,64]],0);
  loft('ankle','knit',[[-17,55,126,64],[6,53,121,62],[23,52,111,55],[31,50,87,34],[53,49,61,10],[68,49,58,4],[72,40,47,3]],0);
  loft('arm','knit',[[-343,33,37,0],[-324,57,60,0],[-294,70,69,0],[-265,66,69,0],[-239,63,64,0],[-218,72,72,0],[-199,66,70,0],[-179,71,72,1],[-132,65,69,1],[-75,68,72,0],[-35,70,75,0],[-7,68,74,0],[17,58,68,0],[32,40,51,0],[38,17,22,0]],0.047);
  loft('elbow','knit',[[-252,38,40,18],[-231,48,49,16],[-213,61,58,14],[-194,55,55,13],[-172,62,60,12],[-147,57,57,11],[-120,65,65,10],[-48,67,69,4],[-16,70,70,0],[24,63,65,0],[49,41,43,0]],0.046);
  loft('elbow','highlight',[[-265,34,38,20],[-259,38,41,20],[-228,44,45,16],[-221,40,43,16]],0);
  loft('elbow','skin',[[-306,20,22,26],[-287,24,26,26],[-270,26,29,24],[-244,27,32,20]],0);
  loft('palm','skin',[[-91,7,24,3],[-76,16,37,3],[-60,19,39,4],[-34,20,36,3],[-11,21,30,1],[18,22,25,0]],0);
  mesh('headPivot','portrait',112,86,(i,u)=>{
    const py=(112-i)*1202/112;
    const j=max(1,sections.findIndex(v=>v[0]>=py));
    const lo=sections[j-1], hi=sections[j], mix=(py-lo[0])/(hi[0]-lo[0]);
    const [,w,front,side]=lo.map((v,k)=>v+mix*(hi[k]-v));
    const angle=(u-.5)*PI,x=w*sin(angle),y=233-.171*py;
    const bump=(h,k,a,b)=>exp(-(((abs(x)-h)/a)**2+((y-k)/b)**2));
    const z=side+(front-side)*cos(angle)**.72+7*bump(43,124,24,20)+3*bump(32,164,24,9)
      -4*bump(32,146,19,11)+12*bump(0,127,10,29)+14*bump(0,107,11,10)
      +6*bump(13,102,6,6)+5*bump(0,75,28,12)+4*bump(0,49,20,11);
    return [x,y,z,.5+x/215,py/1254];
  },false);
  const curve=fn=>Array.from({length:29},(_,j)=>fn(j/28));
  for (const side of [-1,1]) {
    for(let k=0;k<8;k++) {
      const phase=k*.76+side,bottom=-55+25*sin(phase)+3*k;
      loft('headPivot','hair',curve(t=>{
        const y=bottom+(278-bottom)*t, crown=max(0,(y-173)/105);
        const w=(.65+18*min(1,t*4.8))*(1-.6*crown**5);
        const z=(51-k*21+16*sin(t*13+phase))*(1-crown*crown*.9);
        const bend=16*sin(y*.042+phase*.74)+6*cos(y*.064+phase);
        const width=94+11*max(0,(115-y)/200)+bend+9*sin(k*.67);
        return [y,w,w*1.03,z,side*width*sqrt(max(.01,1-crown*crown))+12*crown];
      }),.06);
    }
    for(let k=0;k<5;k++) loft('headPivot','hair',curve(t=>{
      const y=127+9*k+5*side+(127-4*k-5*side)*t;
      const z=52+46*sin(2.16*t)-8*k-17*t**6,w=.5+13*sin(PI*t)+7*t;
      const wave=7*sin(t*9.5+.6*k+.7*side)*sin(t*PI);
      return [y,w,w*.76,z,(16+side*(3+k))*t+side*((93+2*k)*(1-t**1.95)+wave)];
    }));
    for(let j=0;j<5;j++) {
      const len=[31,38,40,36,32][j], thumb=j===4;
      loft('hand'+side,'skin',curve(t=>{
        const r=.3+9*Math.pow(sin(PI*t),.4);
        return [thumb?-78+t*60:-66-2*len*(1-t),r,r,thumb?39-11*t:-22+18*j,side*(thumb?-17:-11+10*t)];
      }));
    }
  }
  for(let i=0;i<4;i++)loft('ankle','trim',[[49-i*7,34,4,67+i*16],[55-i*7,36,5,67+i*16]]);
  if(vertices.length/9>65535)throw Error('Mesh too large');
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
  for(const [name,size,offset] of [['p',3,0],['tex',2,3],['normal',3,5],['mat',1,8]]) {
    const key=gl.getAttribLocation(program,name);
    gl.vertexAttribPointer(key,size,gl.FLOAT,false,36,offset*4);
    gl.enableVertexAttribArray(key);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
  const joint=gl.getUniformLocation(program,'joint'), unit=gl.getUniformLocation(program,'unit');
  const expression=gl.getUniformLocation(program,'expression');
  const smile=gl.getUniformLocation(program,'smile');
  const gaze=gl.getUniformLocation(program,'gaze');
  function node(part,parent,x,y,z,rx=0,ry=0,rz=0){
    const a=sin(rx),b=cos(rx),c=sin(ry),d=cos(ry),e=sin(rz),f=cos(rz);
    const m=[f*d,e*d,-c,0, f*c*a-e*b,e*c*a+f*b,d*a,0, f*c*b+e*a,e*c*b-f*a,d*b,0, x,y,z,1];
    const out=parent?m.map((_,i)=>{
      const j=i%4,k=i-j;
      return parent[j]*m[k]+parent[j+4]*m[k+1]+parent[j+8]*m[k+2]+parent[j+12]*m[k+3];
    }):m;
    gl.uniformMatrix4fv(joint,false,out);
    for(const [start,count] of parts[part]||[])gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,start);
    return out;
  }
  // Face timing. Blinks come at uneven intervals, shut faster than they open
  // and stay shut long enough to show at 30 frames a second.
  let blinkAt=2, mouth=0, seen=0;
  function blink(time){
    let t=time-blinkAt;
    if(t>.25){
      // Sometimes a quick second blink follows.
      blinkAt=time+(Math.random()<.15?.12:2+4*Math.random());
      t=time-blinkAt;
    }
    return t<0?0:t<.07?t/.07:t<.11?1:max(0,1-(t-.11)/.13);
  }
  // A number is the clip's loudness now. Without one, `true` gives uneven
  // syllables with short closures that are not matched to the audio.
  function talk(time,speaking){
    const beat=abs(sin(time*9.4+1.7*sin(time*2.3)));
    const goal=typeof speaking==='number'?speaking:speaking?beat*(.65+.35*sin(time*3.7+1)):0;
    const dt=time-seen;
    seen=time;
    // Stop freezes the pose and clears speaking. A later reply can play
    // before movement resumes, so use its level directly while time is frozen.
    mouth=time?mouth+(goal-mouth)*min(1,max(0,dt)*25):goal;
    return mouth;
  }
  // A warm smile as she starts to speak, settling to a slight one until just
  // after she finishes. Pauses inside a clip arrive as a loudness of zero.
  let grin=0, grinSeen=0, began=null, ended=-9;
  function beam(time,speaking){
    const active=speaking===true||typeof speaking==='number';
    // Stop freezes the clock, so a reply then gets one steady smile.
    if(!time){began=null;ended=-9;return grin=active?.6:0;}
    if(active){began??=time;ended=time;}else began=null;
    const goal=active?(time-began<1.4?1:.45):(time-ended<.7?.45:0);
    grin+=(goal-grin)*min(1,max(0,time-grinSeen)*6);
    grinSeen=time;
    return grin;
  }
  // Her head moves with the line: the chin dips on louder syllables and she
  // tilts a little from side to side, easing back to rest afterwards.
  let nod=0, sway=0, gestureSeen=0;
  function gesture(time,speaking,level){
    // Stop freezes the clock, so the head stays level.
    if(!time)return [nod=0,sway=0];
    const dt=min(.1,max(0,time-gestureSeen));
    gestureSeen=time;
    nod+=(level-nod)*min(1,dt*8);
    sway+=((speaking===true||typeof speaking==='number'?1:0)-sway)*min(1,dt*3);
    return [nod,sway];
  }
  // Her eyes turn against her head so she keeps looking at you, with a small
  // glance now and then. The offset is a distance across the portrait.
  let glanceAt=3, glances=0, glanceX=0, glanceY=0, eyeX=0, eyeY=0, eyeSeen=0;
  function look(time,turned){
    // Stop freezes the clock, so her eyes settle straight ahead of her head.
    if(!time)return [eyeX=0,eyeY=0];
    if(time>glanceAt){
      // Every other glance comes back to you. The sines only vary the timing
      // and direction, leaving the random sequence to her blinks.
      const away=++glances%2, mix=abs(sin(glances*12.9898));
      glanceX=away?(sin(glances*4.7)<0?-1:1)*(.003+.003*mix):0;
      glanceY=away?.0015*(mix-.5):0;
      glanceAt=time+(away?.5+.7*mix:2+3*mix);
    }
    const dt=min(.1,max(0,time-eyeSeen));
    eyeSeen=time;
    // Eyes move in quick jumps, much faster than the head.
    eyeX+=(max(-.008,min(.008,glanceX-.05*turned))-eyeX)*min(1,dt*18);
    eyeY+=(glanceY-eyeY)*min(1,dt*18);
    return [eyeX,eyeY];
  }
  // Draw no more pixels than the screen shows, up to the rig's full size. That
  // size is fixed: a restored context reuses a canvas that may have shrunk.
  // Steps of 64 avoid a new buffer on every frame while she changes size.
  const fullWidth=738, fullHeight=1140;
  function fit(){
    const shown=canvas.clientHeight*devicePixelRatio;
    if(!(shown>0))return;
    const height=min(fullHeight,Math.ceil(shown/64)*64);
    if(canvas.height===height)return;
    canvas.height=height;
    canvas.width=Math.round(height*fullWidth/fullHeight);
  }
  // One forearm lifts while she talks and beats with the louder syllables,
  // the other follows a little. She changes the leading hand each line.
  let raise=0, lead=1, quiet=true, raiseSeen=0;
  function hands(time,speaking){
    // Stop freezes the clock, so her arms stay down.
    if(!time){quiet=true;return raise=0;}
    const active=speaking===true||typeof speaking==='number';
    // A new hand only once the last gesture has nearly come down.
    if(active&&quiet&&raise<.1)lead=-lead;
    quiet=!active;
    const dt=min(.1,max(0,time-raiseSeen));
    raiseSeen=time;
    raise+=((active?1:0)-raise)*min(1,dt*2.5);
    return raise;
  }
  return (time,sit,walk,yaw,speaking,phase)=>{
    fit();
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(unit,2/1230,2/1900);
    const open=talk(time,speaking);
    gl.uniform2f(expression,blink(time),open);
    gl.uniform1f(smile,beam(time,speaking));
    const [dip,tilt]=gesture(time,speaking,open);
    // Arms swing as she walks, and gestures stay small over her lap.
    const talking=hands(time,speaking)*(1-walk)*(1-.55*sit);
    const step=cos(phase)*walk;
    const base=node('',null,0,0,0,.095,yaw);
    const hips=node('hips',base,19*sin(phase)*walk,870-333*sit-(12+22*cos(phase)**2)*walk,0,0,.056*step);
    const torso=node('torso',hips,0,3*sin(time*2),0,.245*sit+.11*sin(PI*sit),.072*step,.014*sin(time));
    const turn=-.32*yaw+.12*sin(time*.9)+.05*tilt*sin(time*1.3);
    // While walking she looks where she is going.
    const eyes=look(time,yaw+turn);
    gl.uniform2f(gaze,eyes[0]*(1-walk),eyes[1]*(1-walk));
    node('headPivot',torso,0,535,8,-.216*sit-.055+.045*sin(time*1.9)+.085*dip,
        turn,.08+.045*cos(time)+.05*tilt*sin(time*2.1));
    for(const s of [-1,1]){
      const swing=step*s, lift=max(0,sin(phase)*s)*walk;
      const bend=1.372*sit, flex=lift*.71+.16*walk;
      const leg=node('thigh',hips,87*s,0,0,-bend+.28*swing-flex/2);
      const knee=node('knee',leg,0,-415,0,bend+flex);
      node('ankle',knee,0,-413,0,-.28*swing-flex/2+.24*lift);
      const gesture=talking*(s===lead?1:.3), beat=gesture*(dip-.3);
      const arm=node('arm',torso,s*183,441,0,-.498*sit-swing*.22-.12*gesture,-s*.16*sit,s*(.085-.175*sit+.05*gesture));
      const elbow=node('elbow',arm,0,-280,0,-.14-.613*sit-.19*walk-.72*gesture-.2*beat);
      const wrist=node('',elbow,0,-269,26,.345*sit);
      // Turn the palm a little toward the viewer.
      const palm=node('palm',wrist,0,0,0,0,-s*(1.23*sit+.7*gesture));
      node('hand'+s,palm,0,0,0);
    }
  };
}
