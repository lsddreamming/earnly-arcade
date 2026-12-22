'use strict';
(()=>{
  const $=id=>document.getElementById(id);
  const stage=$('stage'), face=$('portrait');
  let canvas=document.querySelector('canvas');
  const status=msg=>{$('status').textContent=msg;};
  const pressed=(id,on)=>$(id).setAttribute('aria-pressed',String(on));
  const bound=(x,a,b)=>Math.max(a,Math.min(x,b));
  let render, x=.5, y=.715, tx=x, ty=y, sitting=false, bend=0, turn=0;
  let stream, cameraEpoch=0, starting=false, auto=false, next=0, paused=false;
  let recognition, opted=false, utterance, speaking=false, nickname='';
  const synth=window.speechSynthesis;
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;

  function init(){
    try {
      render=createMira(canvas,face);
      face.hidden=true;
      canvas.hidden=false;
      stage.dataset.view='3d';
    } catch {
      // Reduced graphics mode uses renders of the same articulated rig.
      const sheet=new Image();
      const fallback=document.createElement('canvas');
      fallback.width=328; fallback.height=508;
      const ctx=fallback.getContext('2d');
      canvas.replaceWith(fallback);canvas=fallback;
      sheet.onload=()=>{face.hidden=true;stage.dataset.view='frames';};
      sheet.onerror=()=>status('Mira could not load. Reload to try again.');
      sheet.src='mira-motion.webp';
      render=(time,seat,walk,yaw)=>{
        if(!sheet.naturalWidth)return;
        const frame=walk>.12?8+Math.floor(time*7.3*8/Math.PI)%16:Math.round(seat*7);
        const flip=yaw<0;
        ctx.setTransform(flip?-1:1,0,0,-1,flip?328:0,508);
        ctx.clearRect(0,0,328,508);
        ctx.drawImage(sheet,frame%6*328,Math.floor(frame/6)*508,328,508,0,0,328,508);
      };
    }
  }
  if(face.complete)init(); else {face.onload=init; face.onerror=init;}
  canvas.onwebglcontextlost=e=>{e.preventDefault();render=null;face.hidden=false;status('3D paused. Reload to resume.');};
  canvas.onwebglcontextrestored=init;
  function roam(on){
    auto=on; next=0; pressed('roam',on);
    if(on)status('Roaming on screen · Stop to pause');
  }
  function pose(seat){
    sitting=seat;
    $('sit').textContent=seat?'Stand':'Sit';
  }
  function move(toX,toY,seat=false){
    if(!render)return;
    paused=false;
    pose(seat);
    tx=bound(toX,.14,.86);
    ty=bound(toY,.36,.89);
    if(stream)status(seat?'Tap a cushion to adjust the seat.':'Camera on · Tap to place her feet');
    else status(seat?'Tap Stand to get up':'Tap the floor to walk');
  }
  function sit(){
    roam(false);
    if(sitting)move(x,y);
    else move(stream?x:.5,stream?y:.686,true);
  }
  function walk(){
    roam(false);
    move(x>=.5?.22:.78,.71);
  }
  $('sit').onclick=sit;
  $('walk').onclick=walk;
  $('roam').onclick=()=>{paused=false;roam(!auto);if(!auto){tx=x;ty=y;status('Roam off');}};
  function scale(){
    const target=+($('size').value)/100;
    return Math.min(target*(.68+.105*bend),stage.clientWidth*1.72/stage.clientHeight);
  }
  stage.onclick=e=>{
    if(!render)return;
    const rect=stage.getBoundingClientRect();
    roam(false);
    const nx=(e.clientX-rect.left)/rect.width, ny=(e.clientY-rect.top)/rect.height;
    if(stream) move(nx,ny+(sitting?.25*scale():0),sitting);
    else if(ny>.46&&ny<.55) move(bound(nx,.28,.72),.49+.25*scale(),true);
    else move(nx,bound(ny,.64,.76));
  };
  let last=0;
  function frame(ms){
    requestAnimationFrame(frame);
    if(!render||document.hidden||ms-last<30)return;
    const dt=Math.min(.065,(ms-last)/1000), t=ms/1000;
    last=ms;
    if(auto && ms>next){
      move(sitting||x>.5?.22:.78,.71);
      if(Math.random()<.33)move(.5,.686,true);
      next=ms+5600;
    }
    const d=Math.hypot(tx-x,ty-y), moving=d>.001;
    const target=paused?bend:(sitting&&!moving?1:0);
    bend+=bound(target-bend,-dt*1.55,dt*1.55);
    const walking=moving&&bend<.01;
    const amount=walking?Math.min(1,d*12):0;
    const yaw=amount*Math.sign(tx-x)*1.16+(x-.5)*-.68+.29*bend;
    if(!paused)turn+=bound(yaw-turn,-dt*3.5,dt*3.5);
    if(walking){
      const f=Math.min(1,dt*.33/d);
      x+=(tx-x)*f;y+=(ty-y)*f;
    }
    const h=scale();
    canvas.style.height=h*100+'%';
    canvas.style.left=$('shadow').style.left=x*100+'%';
    canvas.style.top=$('shadow').style.top=y*100+'%';
    render(paused?0:t,bend,amount,turn,speaking);
  }
  requestAnimationFrame(frame);

  function closeCamera(){
    cameraEpoch++; starting=false;
    const current=stream;stream=null;
    current?.getTracks().forEach(track=>track.stop());
    $('feed').srcObject=null;$('feed').hidden=true;
    $('camera').querySelector('span').textContent='Camera';
    pressed('camera',false);
  }
  $('camera').onclick=async()=>{
    if(stream||starting){closeCamera();status('Camera off · Demo room');return;}
    const token=++cameraEpoch;
    starting=true;
    $('camera').querySelector('span').textContent='Cancel';
    status('Waiting for camera permission…');
    try {
      const result=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
      if(token!==cameraEpoch||document.hidden){result.getTracks().forEach(t=>t.stop());return;}
      stream=result;
      const feed=$('feed');
      feed.srcObject=result;
      await feed.play();
      if(token!==cameraEpoch)return;
      feed.hidden=false;starting=false;pressed('camera',true);
      $('camera').querySelector('span').textContent='Turn off';
      status('Camera on · Tap to place Mira. No scene recognition.');
      result.getVideoTracks()[0].onended=()=>{if(stream===result){closeCamera();status('Camera stopped');}};
    } catch {
      if(token===cameraEpoch){closeCamera();status('Camera unavailable. Open in Safari and allow camera access.');}
    }
  };

  function voices(){
    const previous=$('voice').value;
    const list=(synth?.getVoices()||[]).filter(v=>v.lang.startsWith('en'));
    list.sort((a,b)=>Number(b.localService)-Number(a.localService));
    $('voice').replaceChildren(new Option('Automatic',''),...list.map(v=>new Option(v.name,v.voiceURI)));
    $('voice').value=previous;
    return list;
  }
  voices();
  synth?.addEventListener?.('voiceschanged',voices);
  function quiet(){
    utterance=null;speaking=false;synth?.cancel();
  }
  function cancelListen(){
    const task=recognition;recognition=null;
    task?.abort();pressed('talk',false);
  }
  function reply(line){
    cancelListen();quiet();
    $('reply').textContent=line;
    if(!synth||!$('sound').checked||document.hidden)return;
    const u=new SpeechSynthesisUtterance(line);
    const list=voices();
    const choice=list.find(v=>v.voiceURI===$('voice').value)||list.find(v=>/Samantha|Ava|Serena|Zoe|Aria|Jenny|Karen/i.test(v.name));
    if(choice)u.voice=choice;
    u.lang=choice?.lang||'en-US';
    u.rate=[.94,1.04,.99][$('tone').selectedIndex];
    u.pitch=[1,1.06,1.02][$('tone').selectedIndex];
    utterance=u;
    u.onstart=()=>{if(utterance===u)speaking=true;};
    u.onend=u.onerror=()=>{if(utterance===u)speaking=false;};
    synth.speak(u);
  }
  function stop(){
    closeCamera(); cancelListen(); quiet(); roam(false);
    tx=x;ty=y;paused=true;
    status('Stopped · Camera and microphone off');
  }
  $('stop').onclick=stop;
  window.addEventListener('pagehide',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  let lastQuestion=0;
  function respond(raw){
    const msg=raw.trim().toLowerCase().replace(/[!.?]+$/,'');
    if(!msg)return;
    const tone=$('tone').selectedIndex;
    if(/^(?:mira,? )?(?:please )?stop\b/.test(msg)){stop();return;}
    if(/\b(camera off|turn off (the )?camera)\b/.test(msg)){closeCamera();status('Camera off');return;}
    if(/\b(see|looking at|what am i doing|watch me)\b/.test(msg))return reply("I can’t see what’s happening through the web camera. Tell me what you’re up to.");
    if(/^(?:mira,? )?(?:(?:can|could) you |please )?(sit|stand|walk|roam)\b/.test(msg)){
      if(!render)return status('3D unavailable · Try Safari with WebGL.');
      if(/\bsit\b/.test(msg)){if(!sitting)sit();return reply("I’ll settle in here. What are we watching?");}
      if(/\bstand\b/.test(msg)){roam(false);move(x,y);return reply("I’m up. Where to?");}
      if(/\broam\b/.test(msg)){roam(true);return reply("I’ll take a little stroll.");}
      walk();return reply("On my way.");
    }
    const name=msg.match(/^(?:call me|my name is) ([a-z'-]{1,24})$/);
    if(name){nickname=name[1][0].toUpperCase()+name[1].slice(1);return reply('Nice to meet you, '+nickname+'. How’s your night going?');}
    if(/\b(hi|hey|hello|howdy)\b/.test(msg))return reply(['Hey','Well, hey there','Hi'][tone]+(nickname?', '+nickname:'')+'. '+['How was your day?','What kind of trouble are we getting into?','What’s been on your mind?'][tone]);
    if(/how are you|how’s it going/.test(msg))return reply(['I’m enjoying the quiet. How are you doing?','Pretty good for someone made of blue light! How about you?','I’m good. What’s something you’re excited about?'][tone]);
    if(/\b(movie|watch|tv|show)\b/.test(msg))return reply("I’m voting for a comedy. What’s the last one that really made you laugh?");
    if(/\b(stressed|tired|hard|rough|lonely|bad|sad)\b/.test(msg))return reply("That sounds like a lot. Want to talk about it or just sit together?");
    if(/\b(great|good|happy|awesome|amazing)\b/.test(msg))return reply("I’m glad. What was the best part?");
    if(/who are you|your name/.test(msg))return reply("I’m Mira. This web preview knows a few phrases. Try asking me to walk or sit.");
    const questions=['What was that like for you?','Tell me a little more.','How do you feel about that?','What happened next?'];
    reply(questions[lastQuestion++%questions.length]);
  }
  document.querySelector('form').onsubmit=e=>{
    e.preventDefault();const field=$('message');const msg=field.value;field.value='';field.blur();respond(msg);
  };
  function listen(){
    quiet();
    if(!Recognition)return status('Voice input unavailable. Try Safari or type below.');
    try {
      const task=new Recognition();recognition=task;
      task.lang='en-US';task.continuous=false;task.interimResults=false;
      task.onresult=e=>{
        if(recognition!==task||document.hidden)return;
        const words=e.results[0][0].transcript;
        cancelListen();status('You said “'+words.slice(0,65)+'”');respond(words);
      };
      task.onerror=()=>{if(task===recognition){cancelListen();status('Couldn’t hear you. Check microphone access or type.');}};
      task.onend=()=>{if(task===recognition){recognition=null;pressed('talk',false);status('Microphone off');}};
      task.start();pressed('talk',true);status('Listening… Tap the mic to cancel.');
    } catch {cancelListen();status('Microphone unavailable. You can still type.');}
  }
  $('talk').onclick=()=>{
    if(recognition){cancelListen();status('Microphone off');return;}
    if(opted||!Recognition)listen();else $('notice').showModal();
  };
  $('listen').onclick=()=>{opted=true;$('notice').close();listen();};
  $('cancel').onclick=()=>$('notice').close();
  $('options').onclick=()=>{cancelListen();$('settings').showModal();};
  $('sample').onclick=()=>{$('sound').checked=true;reply('Hey, it’s Mira. How does this sound?');};
  $('sound').onchange=quiet;
  $('done').onclick=()=>$('settings').close();
})();
