(()=>{
  'use strict';
  const $=id=>document.getElementById(id);
  const S=window.MiraState, D=window.RealmsDialogue, mind=window.MiraMind, room=window.RealmsRoom;
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const paths={
    back:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',close:'M6 6l12 12M18 6 6 18',
    star:'M12 2q1.6 8.4 10 10-8.4 1.6-10 10Q10.4 13.6 2 12 10.4 10.4 12 2Z',
    room:'M3 10 12 3l9 7v10h-6v-6H9v6H3z',chat:'M5 18 3 22l6-2h5a9 9 0 1 0 0-17h-4a8.5 8.5 0 0 0-5 15M8 10h8m-8 4h5',
    journal:'M4 3h16v18H4zM8 3v18m4-13h5m-5 4h3',
    explore:'M12 2a10 10 0 1 0 .001 0M16 8l-2.5 5.5L8 16l2.5-5.5Z',
    settings:'M3 7h3m5 0h10M3 17h10m5 0h3M6 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0M13 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0',
    phone:'M7 3H4q-2 0-1 5 3 10 13 13 5 1 5-1v-4l-5-2-2 2q-4-2-6-6l2-2z',
    video:'M3 6h12v12H3zM15 10l6-3v10l-6-3z',mic:'M9 5a3 3 0 0 1 6 0v6a3 3 0 1 1-6 0zM5 10v1a7 7 0 0 0 14 0v-1M12 18v4',
    camera:'M2 7h5l2-3h6l2 3h5v13H2zM8 13a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
    wardrobe:'M8 3a4 4 0 0 0 8 0l6 3-2 6-3-1v10H7V11l-3 1-2-6z',
    send:'M12 20V4m-7 7 7-7 7 7',plus:'M12 4v16M4 12h16',
    up:'M7 10H3v11h4zM7 11q5-4 5-9 5 0 3 7h4q3 0 2 4l-2 8H7',
    down:'M7 14H3V3h4zM7 13q5 4 5 9 5 0 3-7h4q3 0 2-4l-2-8H7',
    pin:'M7 3h10l-1 7 4 5H4l4-5zM12 15v7',
    listen:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14',
    image:'M3 4h18v16H3zM3 17l5-5 4 4 4-5 5 6M12 8h.1',
    ar:'M3 8V3h5m8 0h5v5m0 8v5h-5M8 21H3v-5M7 9l5-3 5 3v6l-5 3-5-3zM7 9l5 3 5-3m-5 3v6',
    heart:'M12 21C-9 7 9-1 12 7c3-8 21 0 0 14Z',
    edit:'M15 5l4 4M4 16 17 3q1-1 3 1t1 3L8 20l-5 1z',game:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'
  };
  const icon=key=>`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[key]}"/></svg>`;
  const button=(action,label,cls='',attrs='')=>`<button type="button" data-act="${action}" class="${cls}" ${attrs}>${label}</button>`;
  const round=(a,i,title,attrs='')=>button(a,icon(i),'round',`aria-label="${esc(title)}" title="${esc(title)}" ${attrs}`);
  const action=(a,i,title,sub='')=>button(a,`${icon(i)}<span>${esc(title)}${sub?`<small>${esc(sub)}</small>`:''}</span>${icon('next')}`,'action');
  const cap=v=>v.charAt(0).toUpperCase()+v.slice(1);
  const last=a=>a[a.length-1];
  const at=()=>Date.now();
  const stamp=n=>new Date(n).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  const page=(title,html)=>`<section class="page scroll stack"><h2>${title}</h2>${html}</section>`;
  let s=S.read(),view='',activity='',draft,step=0,voices=[],mode='off',request,noticeTimer,breakAt=at();
  let previewCleanup,selectedMood=-1,puzzle,timer;
  let callText='',pendingCheck=false;
  const photos=new Set();
  const p=()=>s.profile;
  const lang=(en,es)=>p().lang==='es'?es:en;
  const promptOfDay=()=>lang(['What felt a bit easier today?','What do you want to make time for?','What made you laugh recently?','What would you tell a friend in your shoes?','What surprised you today?','What are you looking forward to?','What do you want to leave behind today?'],
    ['¿Qué fue un poco más fácil hoy?','¿Para qué te gustaría encontrar tiempo?','¿Qué te hizo reír hace poco?','¿Qué le dirías a un amigo en tu situación?','¿Qué te sorprendió hoy?','¿Qué esperas con ilusión?','¿Qué te gustaría dejar atrás hoy?'])[new Date().getDay()];
  const context=()=>({profile:p(),activity,messages:s.messages.filter(m=>!m.photo && (m.activity||'')===activity),memories:s.memories,diary:s.diary.filter(m=>m.kind==='reflection')});
  function toast(message,ms=3500){
    clearTimeout(noticeTimer);$('toast').textContent=message;$('toast').hidden=false;
    noticeTimer=setTimeout(()=>$('toast').hidden=true,ms);
  }
  function save(){
    while(s.messages.length>200)dropPhoto(s.messages.shift());
    if(!S.write(s))toast('Storage unavailable. This visit may be lost on reload.',6500);
  }
  function touch(){
    const reschedule=s.notifications.enabled;
    s.lastActive=at();save();
    if(reschedule)mind.reminders(s.notifications,p().lang);
  }
  function reward(quest){
    const earned=S.award(s,quest);
    if(earned)toast(`+${earned} stars · ${s.stars} available`);
    touch();header();
    return earned;
  }
  function close(){
    previewCleanup?.();previewCleanup=null;clearTimeout(timer);
    if($('sheet').open)$('sheet').close();
    $('sheet').replaceChildren();
  }
  function sheet(title,html){
    $('toast').hidden=true;
    previewCleanup?.();previewCleanup=null;
    const el=$('sheet');
    el.innerHTML=`<div class="spread sheet-head"><h2 id="sheetTitle">${esc(title)}</h2>${round('close','close','Close')}</div><div class="stack">${html}<div class="error" role="alert" id="sheetError"></div></div>`;
    if(!el.open)el.showModal();
    el.scrollTop=0;
  }
  function cancel(){
    const current=request;request=null;current?.abort();
  }
  function stop(){
    calls.stop();cancel();
  }
  function cleanup(){
    stop();callText='';$('caption').textContent='';$('vision').textContent='';photos.forEach(url=>URL.revokeObjectURL(url));photos.clear();
  }
  function fail(message){
    if($('sheet').open)$('sheetError').textContent=message;
    else toast(message);
  }
  const calls=window.RealmsCalls.create({
    video:$('localVideo'),
    onText:(text,local)=>{
      if(mode==='dictate'){
        if(screen(text)&&$('message'))$('message').value=text.slice(0,900);
        return '';
      }
      return send(text,local);
    },
    onVoices:list=>{voices=list;if($('voice'))voiceOptions();},
    onCamera:text=>{$('vision').textContent=text;},
    onState:({mode:next,status,speaking})=>{
      const wasCall=mode==='voice'||mode==='video';
      mode=next;
      const active=next==='voice'||next==='video';
      $('call').hidden=!active;
      $('content').hidden=$('top').hidden=active;
      $('localVideo').hidden=next!=='video';
      $('callState').textContent=status;
      $('caption').textContent=callText||lang('Say hello when you’re ready.','Puedes empezar cuando quieras.');
      if(wasCall&&!active){cancel();chatHistory();}
      if($('dictate'))$('dictate').setAttribute('aria-pressed',String(mode==='dictate'));
      if(!active&&status)toast(status,mode==='dictate'?6500:3000);
      talking=speaking;room.update({speaking});
    }
  });

  // The original 3D character remains selectable in the new room, with the
  // existing camera and floor-tracking tools available in a separate studio.
  let draw,talking=false,frameId,angle=0;
  $('scene').addEventListener('pointermove',event=>{
    if(!p().hologram||reduced.matches)return;
    const box=$('scene').getBoundingClientRect();
    angle=Math.max(-.65,Math.min(.65,(event.clientX-box.left)/box.width*1.3-.65));
  });
  const face=new Image();face.src='mira-face.webp';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function project(){
    cancelAnimationFrame(frameId);
    const canvas=$('projection');
    const show=s.complete&&p().hologram&&['room','chat'].includes(view)&&!document.hidden;
    canvas.hidden=true;$('scene').classList.remove('project');
    if(!show)return;
    if(!face.complete){face.onload=project;return;}
    try{
      draw=draw||window.createMira(canvas,face);
      canvas.hidden=false;$('scene').classList.add('project');
      canvas.style.filter=`drop-shadow(0 0 12px #419be9aa) hue-rotate(${{midnight:0,rose:118,mint:-48}[p().outfit]||0}deg)`;
      let previous=-100;
      function paint(ms){
        if(ms-previous>32){
          previous=ms;
          draw(reduced.matches?0:ms/1000,0,0,angle,talking&&!reduced.matches,0);
        }
        if(!reduced.matches)frameId=requestAnimationFrame(paint);
      }
      paint(performance.now());
    }catch{
      canvas.hidden=true;$('scene').classList.remove('project');
      p().hologram=false;save();toast('3D is unavailable here. Showing your illustrated avatar.');
    }
  }
  $('projection').addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(frameId);draw=null;$('scene').classList.remove('project');});
  $('projection').addEventListener('webglcontextrestored',project);
  function header(){
    const ready=s.complete;
    $('home').classList.toggle('with-pet',!!p().pet);
    $('top').innerHTML=`<a class="round button" href="apps.html" aria-label="Back to Apps">${icon('back')}</a>
    <div class="identity"><div class="name">${ready?esc(p().name):'Earnly Realms'}</div><div class="label">${ready?'AI · '+esc(cap(p().role)):'AI companion · 18+'}</div></div>`+
    (ready?button('shop',icon('star')+s.stars,'balance',`aria-label="Room shop, ${s.stars} stars"`)+round('settings','settings','Settings and privacy'):'');
  }
  function navigate(next){
    close();
    if(view!==next)calls.stop();
    view=s.complete?next:s.adult?'setup':'welcome';
    $('home').dataset.view=view;
    $('tabs').hidden=!s.complete;
    $('tabs').innerHTML=s.complete?['room','chat','journal','explore'].map(k=>button('tab:'+k,icon(k)+cap(k),'',k===view?'aria-current="page"':'')).join(''):'';
    document.documentElement.dataset.language=p().lang;
    calls.configure(p());header();room.update(p());project();
    ({welcome,setup,room:home,chat,journal,explore}[view])();
    window.scrollTo(0,0);
  }
  function welcome(){
    $('panel').innerHTML=`<form id="welcome" class="surface stack">
      <div><div class="eyebrow">${icon('star')} The night loft</div><h1>Meet Mira</h1>
      <p>Talk about your day, make a room your own, or step into a story together. Free to use.</p></div>
      <label>Your date of birth<input type="date" required min="1900-01-01" max="${S.day(new Date())}" id="dob" autocomplete="off"></label>
      <small>Adults only. Your birth date isn’t saved. Mira is an AI companion and can make mistakes. For care or emergencies, seek human help.</small>
      <div role="alert" class="error" id="ageError"></div>
      <button class="primary">Get started ${icon('next')}</button></form>`;
  }
  const choices={
    gender:['woman','man','nonbinary'],skin:['honey','umber','peach'],hair:['espresso','copper','silver'],outfit:['midnight','rose','mint'],
    lang:['en','es'],role:['friend','mentor','partner'],style:['thoughtful','expressive','playful'],
    values:['optimism','honesty','curiosity','kindness','humor','creativity']
  };
  const colors={honey:'#efaa78',umber:'#98563e',peach:'#ffd3ae',espresso:'#422b39',copper:'#b5472c',silver:'#babee0',midnight:'#445787',rose:'#db6175',mint:'#73d8bd'};
  function chips(key,label){
    return `<fieldset><legend>${label}</legend><div class="chips" id="choose-${key}">`+choices[key].map(v=>
      button(`choice:${key}:${v}`,(colors[v]?`<i class="swatch" style="--swatch:${colors[v]}"></i>`:'')+({en:'English',es:'Español',partner:'Romantic partner','nonbinary':'Nonbinary'}[v]||cap(v)),'',`aria-pressed="${key==='values'?draft.values.includes(v):draft[key]===v}"`)).join('')+'</div></fieldset>';
  }
  function setup(){
    room.update(draft);
    const fields=step===0?`<label>Companion’s name<input id="name" type="text" value="${esc(draft.name)}" maxlength="24" required autocomplete="off"></label>`+
        chips('gender','Gender')+chips('lang','Chat & voice language'):
      step===1?chips('skin','Skin tone')+chips('hair','Hair')+chips('outfit','Outfit'):
      chips('role','Relationship')+chips('style','Conversation style')+chips('values','Guiding values · choose up to four')+
      (s.complete?'':`<label class="check"><input type="checkbox" id="remember"><span>Keep my profile and history here<small>Optional. Anyone using this browser can read saved chats and notes. Off keeps this visit in the current tab only. Photos disappear on reload.</small></span></label>`);
    const body=`<div class="eyebrow">${icon('star')} ${step+1} of 3</div><h2>${['Make it yours','Choose a look','Set the tone'][step]}</h2>
      ${fields}<div class="row">${step?button('prev','Back'):''}${button('continue',step===2?(s.complete?'Save changes':'Enter the loft'):'Continue '+icon('next'),'primary grow')}</div>`;
    if(!s.complete){
      $('panel').innerHTML=`<section id="setup" class="surface stack">${body}</section>`;
    }else{
      sheet('Your companion',`<div class="preview"><div id="look"></div></div>${body}`);
      previewCleanup=room.mount($('look'));room.update(draft);
    }
  }
  function captureName(){
    if(!$('name'))return true;
    const name=$('name').value.trim();
    if(!name||name.length>24||D.privateDetail(name)||!/^\p{L}[\p{L}\p{M}\p{N} .’'-]*$/u.test(name)||D.safety(name)!=='ok'){
      fail('Start with a letter. Use up to 24 letters, spaces or numbers.');return false;
    }
    draft.name=name;return true;
  }
  function advance(){
    if(!captureName())return;
    if(step<2){step++;setup();return;}
    if(!draft.values.length)return fail('Choose at least one guiding value.');
    if(!s.complete)s.saved=$('remember').checked;
    s.profile=draft;s.complete=true;
    touch();navigate('room');
  }
  function home(){
    const recent=last(s.messages.filter(m=>m.role==='assistant'&&!m.photo&&!m.activity));
    const intro=pendingCheck?lang('How’s your day going? Take a moment to check in if you’d like.','¿Cómo va tu día? Tómate un momento si quieres.'):
      recent?.text||lang(`Hi, I’m ${p().name}. What was the best part of your day?`,`Hola, soy ${p().name}. ¿Qué fue lo mejor de tu día?`);
    $('panel').innerHTML=`<div class="room-actions">
      ${round('edit','wardrobe','Customize companion')}${round('selfie','camera','Take an avatar selfie')}${round('hologram','ar','Toggle 3D hologram',`aria-pressed="${p().hologram}"`)}</div>
      <div class="dock"><div class="eyebrow">${icon('star')} ${pendingCheck?'Daily check-in':esc(p().name)+' · '+(s.saved?'Saved here':'This tab only')}</div>
        <p>${esc(intro)}</p><div class="row">${button('tab:chat',icon('chat')+' Chat','primary grow')}
        ${round('voice','phone','Voice call')}${round('video','video','Video call')}</div></div>`;
  }
  const activities={cafe:'Café scene',stars:'Starlight voyage',reflect:'Guided journal'};
  function chat(){
    pendingCheck=false;
    $('panel').innerHTML=`${activity?`<div class="strip spread">${activities[activity]}${button('end','End activity','link')}</div>`:''}
      <div id="history" role="log" aria-label="Conversation"></div>
      <form id="composer">${round('more','plus','Photos, calls and activities')}
        <input id="message" aria-label="Message" maxlength="900" autocomplete="off" required placeholder="${esc(lang('Message ','Mensaje a ')+p().name)}">
        ${round('dictate','mic','Dictate a message','id="dictate"')}
        <button class="round primary" aria-label="Send" id="send">${icon('send')}</button></form>`;
    chatHistory();
  }
  function chatHistory(){
    const log=$('history');if(!log)return;
    const entries=s.messages.map((m,i)=>({...m,i})).filter(m=>(m.activity||'')===activity);
    const greeting=lang('What’s on your mind?','¿Qué tienes en mente?');
    log.innerHTML=entries.map(m=>{
      const user=m.role==='user',i=m.i;
      const text=m.photo&&photos.has(m.photo)?`<a download="Mira.jpg" href="${esc(m.photo)}"><img width="190" height="224" src="${esc(m.photo)}" alt="${esc(m.text)}"></a>`:esc(m.text);
      const vote=(v,key,title)=>round(`vote:${i}:${v}`,key,title,`aria-pressed="${m.vote===v}"`);
      return `<article class="bubble ${user?'user':''}"><div class="text">${text}</div><div class="meta">
        ${user||m.photo?'':vote(1,'up','More like this')+vote(-1,'down','Less like this')+round('listen:'+i,'listen','Read aloud')}
        ${user&&!activity&&!m.photo?round('pin:'+i,'pin','Save to memory'):''}
        <time>${esc(new Date(m.at).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}))}${m.source?' · '+esc(m.source):''}</time>
        ${round('remove:'+i,'close','Delete message')}</div></article>`;
    }).join('')||`<article class="bubble"><div class="text">${greeting}</div></article>`;
    if(request)log.insertAdjacentHTML('beforeend','<div class="small" role="status">Thinking…</div>');
    $('send').disabled=!!request;
    log.scrollTop=log.scrollHeight;
  }

  function help(){
    stop();
    sheet(lang('Get human support','Busca apoyo humano'),`<p>${lang(
      'If you’re in immediate danger, contact local emergency services now. If you can, move somewhere safer and reach out to someone you trust who can stay with you.',
      'Si estás en peligro inmediato, contacta ahora con los servicios de emergencia locales. Si puedes, busca un lugar seguro y pide a alguien de confianza que se quede contigo.')}</p>
      <h3>${lang('United States & territories','Estados Unidos y territorios')}</h3>
      <p>988 Suicide &amp; Crisis Lifeline</p>
      <div class="pair"><a class="button primary" href="tel:988?oai_link_source=model_response_hotline">${lang('Call','Llama al')} 988</a>
      <a class="button" href="sms:988?oai_link_source=model_response_hotline">${lang('Text','Mensaje al')} 988</a></div>
      <a href="https://988lifeline.org/chat/?oai_link_source=model_response_hotline" rel="noreferrer" class="button">${lang('Chat with a counselor','Hablar con un consejero')}</a>
      <small>${lang('Outside the U.S., contact your local crisis service. Mira is AI, cannot call for help, and cannot replace professional care.','Fuera de EE. UU., busca un servicio de crisis local. Mira es una IA, no puede llamar por ti ni sustituir la ayuda profesional.')}</small>`);
  }
  function screen(text){
    const risk=D.safety(text);
    if(risk==='crisis'){help();return false;}
    if(risk==='underage'){
      stop();close();activity='';
      s.adult=false;s.complete=false;pendingCheck=false;
      $('caption').textContent='';callText='';
      mind.reminders({enabled:false},p().lang);
      S.lock();
      cleanup();s=S.fresh();selectedMood=-1;draft=null;navigate('welcome');
      $('ageError').textContent='This experience is restricted to adults aged 18 and over.';
      return false;
    }
    if(risk!=='ok'||D.privateDetail(text)){
      stop();
      fail(lang('Keep it safe and respectful. Leave out contact information, passwords and private numbers.','Hablemos con respeto. Evita los datos de contacto, contraseñas y números privados.'));
      return false;
    }
    return true;
  }
  function add(role,text,extra={}){
    s.messages.push({role,text,activity,at:at(),...extra});
    while(s.messages.length>200)dropPhoto(s.messages.shift());
  }
  async function send(raw,localAnswer){
    const text=raw.trim().slice(0,900);
    if(!text||!s.complete||!screen(text))return '';
    if(request){toast('One moment, still answering.');return '';}
    const ctx=context();
    add('user',text);
    callText=text;$('caption').textContent=text;
    const turn=request=new AbortController();
    chatHistory();
    try{
      const answer=localAnswer?{text:localAnswer,source:'Camera'}:await mind.compose(ctx,text,turn);
      if(request!==turn||!s.complete)return '';
      let out=answer.text;
      if(!out||D.safety(out)!=='ok'||D.privateDetail(out))out=lang('Let’s take this in another direction.','Cambiemos de tema.');
      if(answer.fact)last(s.messages).fact=answer.fact;
      add('assistant',out,{source:answer.source});
      callText=out;$('caption').textContent=out;
      reward('chat');
      if(view==='room')home();
      return out;
    }catch{
      if(turn===request)fail('This reply was interrupted. Please try again.');
      return '';
    }finally{
      if(request===turn){request=null;chatHistory();}
    }
  }
  function consent(kind,idx){
    if(request)return fail('Wait for this reply before starting audio.');
    const replay=kind==='listen'||kind==='sample',video=kind==='video';
    sheet(({voice:'Voice call',video:'Video call',dictate:'Dictate a message',sample:'Try a voice',listen:'Read aloud'})[kind],
      `<p>${replay?'Your browser may send these words to a speech service to read them aloud.':
        'Your browser may send audio and spoken replies to its speech services. '+(kind==='dictate'?'The mic listens once. Review your words before sending.':'Take turns speaking. Hang up or leave the page to stop listening. Transcripts follow your chat history settings.')}</p>
       ${video?'<p>Your front camera stays on this device. Ask about light and color. No images are saved, and the camera cannot identify people or objects.</p>':''}
       ${button(`start:${kind}:${idx??''}`,replay?'Play voice':video?'Enable camera & mic':'Start listening','primary')}
       ${button('close','Cancel')}`);
  }
  function voiceOptions(){
    const el=$('voice');
    el.replaceChildren(new Option('Device default',''));
    for(const item of voices.filter(v=>v.lang?.toLowerCase().split(/[-_]/)[0]===p().lang)){
      el.add(new Option(item.name+' · '+item.lang,item.voiceURI));
    }
    el.value=p().voice;if(el.selectedIndex<0)el.selectedIndex=0;
  }
  function settings(){
    const n=s.notifications;
    sheet('Settings & privacy',`
      ${action('edit','wardrobe',p().name+' · '+cap(p().role),'Name, appearance, language and relationship')}
      <label>Speaking voice<select id="voice"></select></label>
      ${button('sample','Preview voice')}
      <h3>Gentle check-ins</h3>
      <label class="check"><input id="remind" type="checkbox" ${n.enabled?'checked':''}><span>Check in after a day away<small>Shown in the loft on the web. The iPhone app can also send a local notification with your permission.</small></span></label>
      <div class="pair"><label>Quiet from<input type="time" id="from" value="${esc(n.from)}"></label><label>Until<input type="time" id="to" value="${esc(n.to)}"></label></div>
      ${button('save-reminders','Save check-ins')}
      <h3>Private by default</h3><p>${s.saved?'Saved in this browser. Anyone with access to it can read your history.':'This tab only. A restored tab may bring back its session.'} Your birth date and photo files aren’t saved. Mira uses local conversation rules or an available on-device model. No chat analytics, public model training or cloud sync.</p>
      <p>Up to 200 messages, 100 memories and 90 entries each for diary and moods. Removing a memory leaves any copies in messages or reflections.</p>
      ${button('storage',s.saved?'Switch to this tab only':'Keep on this device')}
      ${button('memory','Review memories')}
      ${button('clear','Clear conversation history','danger')}
      ${button('wipe','Erase all Mira data','danger')}
      <small>Mira has no separate online account. To delete your Earnly Arcade account, go to <a href="profile.html">Profile → Account &amp; Data</a>.</small>
      ${action('help','heart','Human support','Mira cannot provide emergency care.')}
      <a href="privacy.html">Earnly privacy policy</a>`);
    voiceOptions();
  }
  function confirmDelete(all){
    cancel();chatHistory();
    sheet(all?'Erase all Mira data?':'Clear chat history?',`<p>${all?'Remove your profile, messages, notes, diary, saved memories, room, stars and check-ins in this browser. This leaves your Arcade account untouched.':'Remove every message, roleplay, reaction, session photo and generated reflection. Pinned memories, mood logs and personal notes stay until you delete them separately.'} You can’t undo this.</p>
      ${button(all?'erase':'clear-chat',all?'Erase all Mira data':'Clear chat history','danger')}${button('close','Cancel')}`);
  }
  function forget(){
    cleanup();close();activity='';pendingCheck=false;
    mind.reminders({enabled:false},p().lang);
    const ok=S.clear();
    s=S.fresh();draft=null;selectedMood=-1;navigate('welcome');
    if(!ok)$('ageError').textContent='Storage access was denied. Clear this site’s data in your browser settings to finish removal.';
  }
  function memory(){
    sheet('Saved memories',`<p>You choose what to pin. Mira can also use past chats and saved reflections. Personal journal notes stay out of chat.</p>
      ${button('note:memory','Add a memory','primary')}
      ${s.memories.map((m,i)=>`<div class="card"><p class="record">${esc(m.text)}</p><small>${esc(stamp(m.at))}</small><div class="spread">${button('edit-pin:'+i,'Edit','link')}${button('forget:'+i,'Delete','link')}</div></div>`).reverse().join('')||'<p>You haven’t pinned a memory yet. Use the pin beside your message in chat.</p>'}`);
  }
  const moods=['Low','Rough','Okay','Good','Great'];
  function journal(){
    const history=[...s.diary.map((m,i)=>({...m,i})),...s.moods.map((m,i)=>({...m,kind:'mood',i}))].sort((a,b)=>b.at-a.at);
    $('panel').innerHTML=page('Journal',`
      <div class="spread"><small>${s.saved?'Stored in this browser':'This tab only'}</small>${button('memory',icon('pin')+' Memories · '+s.memories.length,'link')}</div>
      <div class="card stack"><h3>How do you feel?</h3><div class="row moods">${moods.map((m,i)=>button('mood:'+i,
        `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" style="color:${['#aeb9ff','#b1d5ff','#d2dfef','#ffc590','#ffdc90'][i]}"><circle cx="12" cy="12" r="10"/><path d="M8 9h.3m7.4 0h.3M8 15q4 ${i*2-4} 8 0"/></svg>${m}`,'',`aria-pressed="${selectedMood===i}"`)).join('')}</div>
        <small>Today's prompt</small><p class="record">${promptOfDay()}</p>${button('note:journal','Write a note','primary')}</div>
      ${action('reflect','star','Create a diary reflection','Use your latest conversation with '+p().name)}
      <h3>Recent entries</h3>
      ${history.map(m=>`<div class="card"><div class="spread"><small>${m.kind==='reflection'?'Reflection · '+esc(m.source):m.kind==='mood'?'Mood':'Personal note'} · ${stamp(m.at)}</small>
        ${round('delete-entry:'+m.kind+':'+m.i,'close','Delete entry')}</div><p class="record">${esc(m.text)}</p></div>`).join('')||'<p>Your mood check-ins, notes and reflections will appear here.</p>'}`);
  }
  function note(kind,index='',text=''){
    sheet(kind==='memory'?'Save a memory':'Personal note',`<p>${kind==='memory'?'You can edit this before pinning it for future conversations.':promptOfDay()+' This note is never used for chat.'}</p>
      <label>${kind==='memory'?'Memory':'Journal entry'}<textarea id="note" maxlength="${kind==='memory'?300:1000}">${esc(text)}</textarea></label>
      ${button(`save-note:${kind}:${index}`,'Save','primary')}`);
  }
  function saveNote(kind,index){
    const text=$('note').value.trim();
    if(!text)return fail('Write a little something first.');
    if(!screen(text))return;
    cancel();
    const item={text,at:at(),kind};
    if(kind==='memory'){
      if(index!=='')s.memories[+index]=item;
      else if(!s.memories.some(m=>m.text===text))s.memories.push(item);
      s.memories=s.memories.slice(-100);
      touch();close();
      if(view==='journal'){journal();memory();}else{chatHistory();toast('Memory saved');}
    }else{
      s.diary.push(item);s.diary=s.diary.slice(-90);reward('journal');close();journal();
    }
  }
  async function reflection(){
    if(request)return fail('A reply is still in progress.');
    const ctx={...context(),activity:'',messages:s.messages.filter(m=>!m.activity&&!m.photo)};
    if(!ctx.messages.some(m=>m.role==='user'))return toast('Send a message in regular chat first.');
    const turn=request=new AbortController();
    sheet('Diary reflection','<p>Looking back at your recent conversation…</p>');
    try{
      const result=await mind.compose(ctx,'',turn,true);
      if(turn!==request)return;
      if(!result.text||D.safety(result.text)!=='ok'||D.privateDetail(result.text))return fail('Try another conversation for this reflection.');
      sheet('Diary reflection',`<small>${result.source} · Review before saving</small><p class="record" id="reflection">${esc(result.text)}</p>
        ${button('keep-reflection:'+result.source,'Save reflection','primary')}${button('close','Discard')}`);
    }finally{if(request===turn)request=null;}
  }
  function explore(){
    $('panel').innerHTML=page('Explore',`
      ${action('shop','star',s.stars+' stars · Room shop','Decorate the loft and meet a new pet')}
      ${action('selfie','camera','Avatar selfie','Make a portrait with the outfit you chose')}
      <h3>Try something together</h3>
      ${action('activity:cafe','chat','The corner café','Roleplay a conversation over coffee')}
      ${action('activity:stars','star','Starlight voyage','Explore a new planet together')}
      ${action('activity:reflect','journal','Guided journaling','Talk through a moment, one question at a time')}
      ${action('play','game','Constellation pairs','Match the cards to earn 10 stars')}
      ${action('breathe','heart','Take a minute','Follow a slow breathing rhythm')}
      <h3>In your space</h3>
      ${action('ar','ar','3D camera studio','Place the classic Mira hologram, pin a spot or scan your room')}`);
  }
  function shop(){
    const names={lamp:'Amber lamp',poster:'Sunset print',sofa:'Velvet sofa',plant:'Loft palm',cat:'Ginger the cat'};
    const today=S.day(new Date());
    const labels={check:'Check in',chat:'Chat',journal:'Write a note',game:'Match pairs'};
    sheet('Room shop',`<div class="preview" style="height:180px"><div id="furnish"></div></div>
      <div class="spread"><h3 class="gold">${s.stars} stars</h3><small>Earned here · no purchases</small></div>
      ${Object.keys(names).map(k=>{
        const owned=s.owned.includes(k),used=k==='cat'?p().pet:p().decor.includes(k);
        return `<div class="spread"><span>${names[k]}</span>${button('equip:'+k,owned?(used?'Remove':'Place'):`Get · ${S.goods[k]} stars`,'',!owned&&s.stars<S.goods[k]?'disabled':'')}</div>`;
      }).join('')}
      <h3>Daily quests</h3>
      ${Object.entries(labels).map(([k,v])=>`<div class="spread"><p>${v}</p><small>${s.rewards[k]===today?'Done':'+'+S.quests[k]+' stars'}</small></div>`).join('')}`);
    previewCleanup=room.mount($('furnish'));room.update(p());
  }
  function startGame(){
    const cards=['star','heart','chat','star','heart','chat'];
    for(let i=cards.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [cards[i],cards[j]]=[cards[j],cards[i]];
    }
    puzzle={cards,found:[],face:[],turns:0};showGame();
  }
  function showGame(){
    const {cards,found,face,turns}=puzzle;
    const done=found.length===cards.length;
    sheet('Constellation pairs',`<p>${done?'All three pairs found in '+turns+' turns.':'Turn over two cards to find a matching pair.'}</p>
      <div class="tiles">${cards.map((v,i)=>{
        const up=found.includes(i)||face.includes(i);
        return button('flip:'+i,up?icon(v):'?',found.includes(i)?'matched':'',`aria-label="Card ${i+1}${up?': '+v:''}" ${up?'disabled':''}`);
      }).join('')}</div>${done?button('play','Play again','primary'):''}`);
  }
  function flip(i){
    const g=puzzle;
    if(g.face.length>=2||g.found.includes(i)||g.face.includes(i))return;
    g.face.push(i);
    if(g.face.length===2){
      g.turns++;
      if(g.cards[g.face[0]]===g.cards[i]){
        g.found.push(...g.face);g.face=[];
        if(g.found.length===6)reward('game');
      }else timer=setTimeout(()=>{g.face=[];showGame();},820);
    }
    showGame();
  }
  function breathe(){
    sheet('Take a minute','<p>Follow at a comfortable pace. Stop whenever you like.</p><div class="card stack" style="text-align:center"><h2 id="phase"></h2><p id="count"></p></div>'+button('close','Finish'));
    let ticks=0;
    function beat(){
      $('phase').textContent=ticks===60?'Welcome back':ticks%10<4?'Breathe in':'Breathe out';
      $('count').textContent=(60-ticks)+' seconds left';
      if(ticks++<60)timer=setTimeout(beat,1000);
    }
    beat();
  }

  // Keep all photos in object URLs for the open page only. Decode and re-encode
  // selected pictures to drop metadata. Local color sampling needs no vision service.
  function dropPhoto(m){
    if(m?.photo&&photos.delete(m.photo))URL.revokeObjectURL(m.photo);
  }
  async function picture(file){
    if(file&&(!/^image\/(jpeg|png|webp)$/i.test(file.type)||file.size>10000000))return fail('Pick a JPEG, PNG or WebP under 10 MB.');
    if(request)return fail('Finish the current turn first.');
    const turn=request=new AbortController();
    let url;
    try{
      let blob,answer;
      if(file){
        const img=new Image();img.src=url=URL.createObjectURL(file);
        await img.decode();
        if(img.naturalWidth*img.naturalHeight>26000000)throw Error();
        const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
        const scale=Math.min(1,960/Math.max(img.naturalWidth,img.naturalHeight));
        canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
        canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
        ctx.drawImage(img,0,0,canvas.width,canvas.height);
        blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.88));
        ctx.drawImage(canvas,0,0,1,1);
        const [r,g,b]=ctx.getImageData(0,0,1,1).data;
        const color=Math.max(r,g,b)-Math.min(r,g,b)<15?lang('muted','suaves'):r>b?lang('warm','cálidos'):lang('cool','fríos');
        answer=lang(`I notice ${color} tones. What do you like about this photo?`,`Veo tonos ${color}. ¿Qué te gusta de esta foto?`);
      }else blob=await room.selfie();
      if(request!==turn||!s.complete)return;
      if(!blob)throw Error();
      const photo=URL.createObjectURL(blob);photos.add(photo);
      add(file?'user':'assistant',file?'Photo from this device':'Avatar selfie',{photo});
      if(answer)add('assistant',answer,{source:'Local color'});
      request=null;navigate('chat');
      toast(file?'Photo stays here until reload.':'Tap the selfie to save it.');
    }catch{if(request===turn)fail('Couldn’t read the picture. Try a smaller JPEG.');}
    finally{if(url)URL.revokeObjectURL(url);if(request===turn)request=null;chatHistory();}
  }
  function checkIn(){
    if(document.hidden||!s.complete)return;
    if(!request&&mode==='off'&&!$('sheet').open&&view==='room'&&S.due(s)){
      pendingCheck=true;s.notifications.last=at();save();home();
    }
    if(at()-breakAt>1800000){
      breakAt=at();toast(lang('A stretch or a screen break might feel good.','¿Te vendría bien descansar un poco?'),10000);
    }
  }
  function updateStorage(){
    const previous=s.saved;s.saved=!previous;
    if(!S.write(s)){s.saved=previous;return fail('Couldn’t change storage. Check browser permissions.');}
    if(previous){
      try{localStorage.removeItem(S.key);}
      catch{s.saved=true;return fail('Couldn’t remove the saved copy. Clear site data in your browser.');}
    }
    navigate(view);toast(s.saved?'Saved on this device':'Using this tab only');
  }
  async function reminders(){
    const n=s.notifications;
    if(!$('from').value||!$('to').value||$('from').value===$('to').value)return fail('Choose two different quiet-hour times.');
    n.enabled=$('remind').checked;n.from=$('from').value;n.to=$('to').value;
    s.lastActive=at();pendingCheck=false;save();close();
    if(view==='room')home();
    const scheduled=await mind.reminders(n,p().lang,n.enabled);
    if(n===s.notifications)toast(!n.enabled?'Check-ins off':scheduled?'Check-in scheduled on this iPhone':'Check-ins will appear in the loft only');
  }
  function changeChoice(key,value){
    if(!choices[key]?.includes(value))return;
    if(key==='values'){
      if(draft.values.includes(value))draft.values=draft.values.filter(k=>k!==value);
      else if(draft.values.length===4)return fail('Choose up to four values.');
      else draft.values.push(value);
    }else{
      if(key==='lang'&&value!==draft.lang)draft.voice='';
      draft[key]=value;
    }
    for(const b of $('choose-'+key).children){
      const v=b.dataset.act.split(':')[2];
      b.setAttribute('aria-pressed',key==='values'?draft.values.includes(v):draft[key]===v);
    }
    room.update(draft);
  }
  function more(){
    sheet('Chat together',`
      ${action('voice','phone','Voice call')}
      ${action('video','video','Video call')}
      ${action('selfie','camera','Get an avatar selfie','Rendered here with your illustrated look')}
      <label class="action button">${icon('image')} Choose a photo<input hidden type="file" id="photo" accept="image/png,image/jpeg,image/webp"></label>
      <small>Photos stay on this page until reload. Mira can comment on colors. Only select pictures you have permission to share.</small>
      ${action('tab:explore','explore','Activities')}
      ${action('help','heart','Get human support')}`);
  }
  function playActivity(key){
    activity=key;
    const intro={
      cafe:lang('I’ve grabbed the table by the café window. What should we order?','Conseguí la mesa junto a la ventana. ¿Qué pedimos?'),
      stars:lang('Two moons rise over a glass valley. Do we follow the river or climb the ridge?','Dos lunas iluminan un valle de cristal. ¿Seguimos el río o subimos a la cima?'),
      reflect:promptOfDay()
    };
    if(key&&!s.messages.some(m=>m.activity===key))add('assistant',intro[key]);
    navigate('chat');
  }
  function dispatch(a,b,c){
    if(a==='close'){
      if($('sheetTitle')?.textContent==='Diary reflection')cancel();
      close();room.update(p());return;
    }
    if(a==='choice')return changeChoice(b,c);
    if(a==='prev'){step--;return setup();}
    if(a==='continue')return advance();
    if(!s.complete)return;
    if(request&&['activity','end','edit','play','selfie','breathe'].includes(a))return fail('Finish this turn first.');
    const m=s.messages[+b];
    switch(a){
      case 'tab': return navigate(b);
      case 'edit': draft={...p(),values:p().values.slice()};step=0;return setup();
      case 'shop':return shop();
      case 'equip':
        if(!S.equip(s,b))return fail('More stars needed.');
        save();header();return shop();
      case 'hologram':p().hologram=!p().hologram;project();home();save();return;
      case 'settings':return settings();
      case 'more':return more();
      case 'ar':return sheet('3D camera studio',`<p>The original blue hologram uses separate movement commands, voice clips and camera controls. Your loft conversation stays here. Returning reloads the page and clears session photos.</p>
        <a class="button primary" href="mira-ar.html">Open camera studio</a>`);
      case 'selfie':close();return picture();
      case 'voice':case 'video':case 'dictate':case 'listen':case 'sample':
        if(a==='dictate'&&mode==='dictate')return calls.stop();
        return consent(a,b);
      case 'start':
        close();
        if(b==='listen'||b==='sample'){
          const text=b==='listen'?s.messages[+c]?.text:lang(`Hello, I’m ${p().name}. Nice to meet you.`,`Hola, soy ${p().name}. Mucho gusto.`);
          if(text&&D.safety(text)==='ok')calls.speak(text);
        }else{callText='';calls.start(b);}
        return;
      case 'hangup':return calls.stop();
      case 'vote':
        if(!m||m.role!=='assistant')return;
        m.vote=m.vote===+c?0:+c;save();
        document.querySelectorAll(`[data-act^="vote:${b}:"]`).forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.act===`vote:${b}:${m.vote}`)));
        return;
      case 'remove':
        if(!m)return;
        stop();dropPhoto(m);s.messages.splice(+b,1);save();chatHistory();return;
      case 'pin':if(m)return note('memory','',m.fact||m.text);return;
      case 'activity':return playActivity(b);
      case 'end':return playActivity('');
      case 'mood':
        selectedMood=+b;s.moods.push({text:moods[+b],at:at()});s.moods=s.moods.slice(-90);reward('check');return journal();
      case 'note':return note(b);
      case 'save-note':return saveNote(b,c);
      case 'memory':return memory();
      case 'edit-pin':return note('memory',b,s.memories[+b].text);
      case 'forget':cancel();s.memories.splice(+b,1);save();if(view==='journal')journal();chatHistory();return memory();
      case 'delete-entry':cancel();(b==='mood'?s.moods:s.diary).splice(+c,1);save();return journal();
      case 'reflect':return reflection();
      case 'keep-reflection':
        s.diary.push({text:$('reflection').textContent,kind:'reflection',source:b,at:at()});s.diary=s.diary.slice(-90);
        reward('journal');close();return journal();
      case 'breathe':return breathe();
      case 'play':return startGame();
      case 'flip':return flip(+b);
      case 'help':return help();
      case 'save-reminders':return reminders();
      case 'storage':return updateStorage();
      case 'wipe':case 'clear':return confirmDelete(a==='wipe');
      case 'erase':return forget();
      case 'clear-chat':
        cleanup();callText='';$('caption').textContent='';s.messages=[];s.diary=s.diary.filter(m=>m.kind!=='reflection');activity='';
        save();navigate('room');toast('Conversation history cleared');return;
    }
  }
  document.addEventListener('click',e=>{
    const button=e.target.closest('[data-act]');
    if(button&&!button.disabled)dispatch(...button.dataset.act.split(':'));
  });
  document.addEventListener('change',e=>{
    if(e.target.id==='photo'&&e.target.files[0]){const file=e.target.files[0];close();picture(file);}
    if(e.target.id==='voice'){p().voice=e.target.value;calls.configure(p());save();}
  });
  document.addEventListener('submit',e=>{
    e.preventDefault();
    if(e.target.id==='welcome'){
      const valid=S.adult($('dob').value);
      $('dob').value='';
      if(!valid){$('ageError').textContent='You must be at least 18 to use Earnly Realms.';return;}
      const previous=S.read(true);
      if(previous.complete){
        for(const k of ['sessionStorage','localStorage']){try{window[k].removeItem(S.key+'.lock');}catch{}}
        s=previous;navigate('room');return;
      }
      s.adult=true;draft={...p(),values:p().values.slice()};step=0;navigate('setup');
    }
    if(e.target.id==='composer'&&!request){
      if(mode==='dictate')calls.stop();
      const field=$('message'),text=field.value;
      field.value='';send(text);
    }
  });
  $('sheet').addEventListener('cancel',e=>{e.preventDefault();dispatch('close');});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){
      stop();chatHistory();
      if($('sheetTitle')?.textContent==='Diary reflection')close();
    }
    else{breakAt=at();checkIn();}
    project();
  });
  window.addEventListener('pagehide',()=>{stop();cancelAnimationFrame(frameId);});
  window.addEventListener('pageshow',e=>{
    if(e.persisted){
      cleanup();close();s=S.read();activity='';draft=null;selectedMood=-1;pendingCheck=false;
      navigate('room');checkIn();
    }
  });
  window.addEventListener('storage',e=>{
    if(s.saved&&(e.key===S.key||e.key===S.key+'.lock'||e.key===null)){
      pendingCheck=false;
      cleanup();close();s=S.read();activity='';draft=null;selectedMood=-1;navigate('room');
      toast('Mira updated in another tab.');
    }
  });
  function size(){
    const visual=window.visualViewport;
    if(visual&&visual.scale===1){
      $('home').style.setProperty('--usable',Math.round(visual.height)+'px');
      const history=$('history');if(history)history.scrollTop=history.scrollHeight;
    }
  }
  window.visualViewport?.addEventListener('resize',size);
  size();room.mount($('loft'));navigate('room');
  checkIn();setInterval(checkIn,60000);
})();
