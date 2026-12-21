(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const native=window.EarnlySleepNative;
  let nativePoll=false;
  if(native)$('platformNotice').textContent='Native recording preview: recording is designed to continue with the screen locked. Interruptions may end recording. Overnight reliability has not yet been device-tested.';
  const DB = 'earnly-sleep-private-v1', INTERVAL = 20000, eventThreshold = -35, STALE_MS = 60000;
  let database, session = null, stream, context, source, analyser, recorder, segmentTimer, meterTimer, tickTimer, wakeLock;
  let segmentStart = 0, peak = -100, nextChunk = [], pending = Promise.resolve(), segmentComplete = Promise.resolve(), stopping = false, busy = false, selected = null, urls = [], history = [];
  let lastCommitted=null, reportItems=[], clipFilter='all', clipLimit=30, reportToken=0, playingAudio=null;
  const uid = () => globalThis.crypto?.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2);
  const duration = ms => {const m = Math.max(0, Math.floor(ms / 60000)); return Math.floor(m/60)+'h '+String(m%60).padStart(2,'0')+'m';};
  const preciseDuration = ms => !Number.isFinite(ms)||ms<0?'—':ms<60000?Math.floor(ms/1000)+'s':duration(ms);
  const shortDate = ms => new Date(ms).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
  const clock = ms => new Date(ms).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
  const el = (tag, text, cls) => {const node = document.createElement(tag); if(text !== undefined)node.textContent=text;if(cls)node.className=cls;return node;};
  const notify = text => $('notice').textContent = text;
  const db = () => database || (database = new Promise((resolve,reject) => {
    const req = indexedDB.open(DB,1);
    req.onupgradeneeded = () => {
      const d = req.result; d.createObjectStore('nights',{keyPath:'id'});
      d.createObjectStore('clips',{keyPath:'id'}).createIndex('nightId','nightId');
    };
    req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
  }));
  async function tx(stores, mode, action) {
    const d = await db();
    return new Promise((resolve,reject) => {
      const t=d.transaction(stores,mode);
      let result;
      t.oncomplete=()=>resolve(result?.result);
      t.onerror=t.onabort=()=>reject(t.error || Error('Local storage failed'));
      try{result=action(t);}catch(error){t.abort();reject(error);}
    });
  }
  const putNight = n => tx(['nights'],'readwrite',t=>t.objectStore('nights').put({...n}));
  const all = () => tx(['nights'],'readonly',t=>t.objectStore('nights').getAll());
  async function clipsFor(id){
    if(history.find(n=>n.id===id)?.native)return (await native.plugin.clips({id})).clips;
    const d=await db();
    // Stream only report metadata into memory instead of retaining a whole night's audio.
    return new Promise((resolve,reject)=>{
      const t=d.transaction(['clips'],'readonly'),items=[];
      const request=t.objectStore('clips').index('nightId').openCursor(id);
      t.oncomplete=()=>resolve(items);
      t.onabort=()=>reject(t.error||Error('Could not load saved clips'));
      request.onerror=()=>reject(request.error||Error('Could not read saved clips'));
      request.onsuccess=()=>{
        const cursor=request.result;
        if(!cursor)return;
        const {id,nightId,started,ended,detected,pattern,tag}=cursor.value;
        items.push({id,nightId,started,ended,detected,pattern,tag});
        cursor.continue();
      };
    });
  }
  async function readClipAudio(item){
    const stored=await tx(['clips'],'readonly',t=>t.objectStore('clips').get(item.id));
    if(!stored||stored.nightId!==item.nightId)throw Error('Saved clip unavailable');
    if(stored.bytes instanceof ArrayBuffer && stored.bytes.byteLength)return new Blob([stored.bytes],{type:stored.mimeType||'application/octet-stream'});
    // Older preview recordings stored a Blob directly.
    if(stored.blob instanceof Blob && stored.blob.size)return stored.blob;
    throw Error('Saved audio unavailable');
  }
  async function claimNight(n) {
    const d=await db();
    return new Promise((resolve,reject)=>{
      const t=d.transaction(['nights'],'readwrite'),store=t.objectStore('nights');
      let blocked=false;
      t.oncomplete=()=>resolve();t.onabort=t.onerror=()=>reject(blocked?Error('An active recording is already open on this device.'):t.error||Error('Local storage failed'));
      const req=store.getAll();
      req.onsuccess=()=>{
        const now=Date.now();
        for(const other of req.result.filter(item=>item.state==='active')){
          if(now-other.lastSaved<STALE_MS){blocked=true;t.abort();return;}
          store.put({...other,state:'interrupted',ended:Math.max(other.started,other.lastSaved||other.started)});
        }
        store.put({...n});
      };
    });
  }
  function saveChunk(n, clip) {
    return tx(['nights','clips'],'readwrite',t=>{t.objectStore('nights').put({...n});if(clip)t.objectStore('clips').put(clip);});
  }
  async function eraseNight(id) {
    await tx(['nights','clips'],'readwrite',t=>{
      t.objectStore('nights').delete(id);
      const req=t.objectStore('clips').index('nightId').openKeyCursor(id);
      req.onsuccess=()=>{const cursor=req.result;if(cursor){t.objectStore('clips').delete(cursor.primaryKey);cursor.continue();}};
    });
  }
  const card=document.querySelector('.session-card');
  let dimTimer, soundTimer, noise, samples, hits, bursts, above, mask;
  function brighten(){
    clearTimeout(dimTimer);
    card.classList.remove('dim');
    if(!$('bed').hidden)dimTimer=setTimeout(()=>card.classList.add('dim'),15000);
  }
  for(const event of ['pointerdown','keydown','change'])card.addEventListener(event,brighten);
  let floorSamples=[], settleUntil=0;
  function isEvent(db){
    if(!noise)return performance.now()>=settleUntil && db>=eventThreshold;
    if(performance.now()<settleUntil)return false;
    // Track the median of the last six seconds, across segment boundaries.
    const sorted=floorSamples.slice().sort((a,b)=>a-b);
    const threshold=Math.max(eventThreshold,sorted[Math.floor(sorted.length/2)]+9);
    floorSamples.push(db);
    if(floorSamples.length>24)floorSamples.shift();
    return sorted.length>=8 && db>=threshold;
  }
  function silence(){
    if(noise)settleUntil=performance.now()+500;
    clearTimeout(soundTimer);
    if(noise){noise.stop();noise.disconnect();noise=null;}
    $('noiseInfo').textContent='';
  }
  function sound(){
    silence();
    const kind=$('noise').value;
    if(!kind||!context)return;
    try{
      const rate=context.sampleRate, buffer=context.createBuffer(1,rate*6,rate);
      const data=buffer.getChannelData(0);
      let low=0;
      for(let i=0;i<data.length;i++){
        const white=Math.random()*2-1;
        low=.96*low+.04*white;
        data[i]=kind==='white'?white*.22:kind==='fan'?low+.05*Math.sin(2*Math.PI*90*i/rate):
          kind==='waves'?low*(.65-.35*Math.cos(2*Math.PI*i/data.length)):white*.13+low*.55;
      }
      const gain=context.createGain(), now=context.currentTime, seconds=Number($('minutes').value)*60;
      gain.gain.setValueAtTime(0,now);
      gain.gain.linearRampToValueAtTime(.22,now+1);
      gain.gain.setValueAtTime(.22,now+seconds-5);
      gain.gain.linearRampToValueAtTime(0,now+seconds);
      noise=context.createBufferSource();noise.buffer=buffer;noise.loop=true;
      noise.connect(gain).connect(context.destination);noise.start();mask=true;
      floorSamples=[];settleUntil=performance.now()+1100;
      $('noiseInfo').textContent='Ends at '+clock(Date.now()+seconds*1000);
      soundTimer=setTimeout(()=>{silence();$('noise').value='';},seconds*1000);
    }catch{$('noise').value='';$('noiseInfo').textContent='Sound unavailable on this device.';}
  }
  $('noise').onchange=$('minutes').onchange=sound;
  function patternName(){
    if(mask)return 'Bedside sound on';
    if(!samples)return 'Unclassified';
    if(!hits)return 'Quiet';
    if(hits/samples>.7)return 'Sustained sound';
    return bursts>=3?'Repeated sounds':'Brief sound';
  }
  function setUI(active) {
    const bedside=active&&!session.native&&session.mode!=='timer';
    document.body.classList.toggle('bedtime',bedside);
    $('bed').hidden=!bedside;$('charge').hidden=active;
    brighten();
    if(bedside)card.scrollTop=0;
    else $('noise').value='';
    $('start').hidden=active; $('timer').hidden=active; $('stop').hidden=!active;
    $('consentRow').hidden=active; $('modeRow').hidden=active;
    $('back').setAttribute('aria-disabled',String(active));
    document.querySelector('.public-footer').hidden=active;
    $('showManual').disabled=active; $('deleteAll').disabled=active; $('deleteNight').disabled=active;
    $('sessionStatus').classList.toggle('active',active);
    $('sessionStatus').replaceChildren(el('i','','dot'),document.createTextNode(active?' '+(session.mode==='timer'?'Tracking time':'Recording audio'):' Ready to track'));
    $('sessionDetail').textContent=active?'Elapsed time in this session':'Time tracked tonight';
    if(!active){$('captureStatus').textContent='Microphone off'; $('meterBar').style.width='0';document.querySelector('.meter').setAttribute('aria-valuenow','0');}
  }
  function updateClock(){
    $('clock').textContent=clock(Date.now());
    if(session)$('elapsed').textContent=duration(Date.now()-session.started);
  }
  function releaseAudio(){
    silence();clearTimeout(segmentTimer);clearInterval(meterTimer);
    if(stream)stream.getTracks().forEach(t=>t.stop());
    try{source?.disconnect();}catch{} try{context?.close().catch(()=>{});}catch{}
    stream=context=source=analyser=recorder=null;
    if(wakeLock){wakeLock.release().catch(()=>{});wakeLock=null;}
  }
  function sampleLevel(){
    if(!analyser)return;
    const data=new Float32Array(analyser.fftSize);analyser.getFloatTimeDomainData(data);
    let sum=0; for(const value of data)sum+=value*value;
    const db=20*Math.log10(Math.max(0.00001,Math.sqrt(sum/data.length)));
    samples++;
    const detectedNow=isEvent(db);
    if(detectedNow){hits++;if(!above)bursts++;}
    above=detectedNow;
    peak=Math.max(db,peak);
    const level=Math.round(Math.min(100,Math.max(0,(db+65)*100/65)));
    $('meterBar').style.width=level+'%';document.querySelector('.meter').setAttribute('aria-valuenow',String(level));
    $('captureStatus').textContent=noise&&(performance.now()<settleUntil||floorSamples.length<8)?'Recording · learning background sound':detectedNow?'Recording · sound detected':'Recording · listening';
  }
  function mime(){
    return ['audio/mp4','audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus'].find(type=>MediaRecorder.isTypeSupported(type));
  }
  function beginSegment(){
    if(!session||stopping)return;
    hits=samples=bursts=0;above=false;mask=!!noise;peak=-100;nextChunk=[];segmentStart=Date.now();
    const options=mime();const r=new MediaRecorder(stream,options?{mimeType:options,audioBitsPerSecond:32000}:{audioBitsPerSecond:32000});
    recorder=r;
    let segmentDone; segmentComplete=new Promise(resolve=>{segmentDone=resolve;});
    r.ondataavailable=event=>{if(event.data?.size)nextChunk.push(event.data);};
    r.onerror=()=>stop('Microphone recording failed.',true);
    r.onstop=()=>{
      const n=session;
      if(!n){segmentDone();return;}
      const ended=Date.now(), starts=segmentStart, detected=hits>0;
      const blob=new Blob(nextChunk,{type:r.mimeType || nextChunk[0]?.type || 'application/octet-stream'});
      if(!blob.size){
        n.inputFailed=true;segmentDone();
        if(!stopping)void stop('No audio was captured. Check the microphone and review the saved portion.',true);
        return;
      }
      const clip=(n.mode==='all'||detected)?{id:uid(),nightId:n.id,started:starts,ended,detected,pattern:patternName(),peak,mimeType:blob.type}:null;
      n.lastSaved=ended;n.audioMs+=Math.max(0,ended-starts);
      if(clip)n.clipCount++;if(detected)n.eventCount++;
      const snapshot={...n};
      pending=pending.then(async()=>{
        if(n.storageFailed)return;
        // Byte buffers avoid WebKit IndexedDB Blob persistence failures.
        if(clip)clip.bytes=await blob.arrayBuffer();
        await saveChunk(snapshot,clip);
        lastCommitted=snapshot;
      }).catch(()=>{
        n.storageFailed=true;
        if(session===n)void stop('Storage is full or unavailable. The saved portion is retained.',true);
      });
      segmentDone();
      if(!stopping){try{beginSegment();}catch{void stop('Recording could not continue.',true);}}
    };
    r.start();
    segmentTimer=setTimeout(()=>{if(r.state==='recording')r.stop();},INTERVAL);
  }
  async function start(mode){
    if(session||busy||$('start').disabled)return;
    if(nativePoll){notify('Checking recording status. Please try again in a moment.');return;}
    if(mode!=='timer' && !$('consent').checked){notify('Confirm recording consent before starting.');return;}
    if(playingAudio){playingAudio.pause();playingAudio=null;}
    closeReport();
    if(native && mode!=='timer'){
      busy=true;$('start').disabled=true;$('timer').disabled=true;notify('');
      try{
        session=await native.plugin.start({mode,consent:$('consent').checked});
        setUI(true);updateClock();$('captureStatus').textContent='Native microphone active';
      }catch(error){notify(error.message||'Native microphone could not start.');}
      finally{busy=false;$('start').disabled=false;$('timer').disabled=false;}
      return;
    }
    if(mode!=='timer' && (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder || !window.AudioContext && !window.webkitAudioContext)){
      notify('Microphone recording is unavailable in this environment. You can still track time without audio.');return;
    }
    busy=true;$('start').disabled=true;$('timer').disabled=true;notify('');
    try {
      await db();
      if(mode!=='timer'){
        stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:false}});
        if(document.hidden)throw Error('Return to Earnly Sleep to start recording.');
        context=new (window.AudioContext||window.webkitAudioContext)();
        await context.resume();source=context.createMediaStreamSource(stream);analyser=context.createAnalyser();analyser.fftSize=1024;source.connect(analyser);
      }
      if(document.hidden)throw Error("Return to the sleep screen.");
      const now=Date.now(); session={id:uid(),started:now,ended:null,lastSaved:now,mode,clipCount:0,eventCount:0,audioMs:0,state:'active'};
      pending=Promise.resolve();await claimNight(session);lastCommitted={...session};
      if(mode!=='timer'){
        stream.getAudioTracks().forEach(t=>t.addEventListener('ended',()=>{if(session&&!stopping)void stop('Microphone disconnected.',true);},{once:true}));
        settleUntil=0;beginSegment();meterTimer=setInterval(sampleLevel,250);
      }else $('captureStatus').textContent='Microphone off · timer only';
      setUI(true);updateClock();
      if(navigator.wakeLock && !document.hidden)navigator.wakeLock.request('screen').then(lock=>{if(session&&!stopping)wakeLock=lock;else lock.release().catch(()=>{});}).catch(()=>{});
    }catch(error){
      if(session){const id=session.id;session=null;await eraseNight(id).catch(()=>{});}
      releaseAudio();setUI(false);
      notify(error.message.startsWith('An active recording')?error.message:error.name==='NotAllowedError'?'Microphone permission was denied. Enable it in your settings or track time without audio.':'Could not start. Check microphone permissions and available device storage.');
    }finally{busy=false;$('start').disabled=false;$('timer').disabled=false;}
  }
  async function stop(reason='',interrupted=false){
    if(!session||stopping)return;stopping=true;$('stop').disabled=true;
    if(session.native){
      try{const result=await native.plugin.stop();session=null;setUI(false);
        if(!result?.persisted)notify('Recording stopped, but the final report could not be saved. Previously saved clips may be available.');
        else if(result.state==='interrupted')notify('Recording was interrupted. Only the saved portion is in your journal.');
        else notify('Night saved locally. Open your report below.');
        await refresh();}
      catch{notify('Could not stop or refresh recording. Check your journal.');}
      finally{stopping=false;$('stop').disabled=false;}
      return;
    }
    clearTimeout(segmentTimer);clearInterval(meterTimer);
    const n=session;
    if(recorder){
      const finishing=segmentComplete;
      if(recorder.state!=='inactive'){try{recorder.stop();}catch{}}
      let timeout;
      const completed=await Promise.race([finishing.then(()=>true),new Promise(resolve=>{timeout=setTimeout(()=>resolve(false),3500);})]);
      clearTimeout(timeout);if(!completed)n.inputFailed=true;
      if(recorder){recorder.onstop=null;recorder.ondataavailable=null;}
    }
    releaseAudio();await pending;
    if(n.storageFailed&&lastCommitted){const failed=n.inputFailed;Object.assign(n,lastCommitted);n.storageFailed=true;if(failed)n.inputFailed=true;}
    n.ended=n.storageFailed||n.inputFailed||interrupted?Math.max(n.started,n.lastSaved):Date.now();n.state=interrupted||n.storageFailed||n.inputFailed?'interrupted':'saved';
    const message=n.storageFailed?'Storage was unavailable. Only the previously saved portion is retained.':n.inputFailed?'Recording was interrupted. Review the saved portion in your journal.':reason||'Night saved locally. Open your report below.';
    try{await putNight(n);notify(message);}
    catch{notify('Unable to save the final report. Previously stored segments may still be available.');}
    session=null;stopping=false;$('stop').disabled=false;setUI(false);
    await refresh().catch(()=>notify('Could not refresh your journal.'));
  }
  function revoke(){if(playingAudio){playingAudio.pause();playingAudio=null;}document.querySelectorAll('#clips audio').forEach(audio=>{audio.pause();audio.removeAttribute('src');audio.load();});urls.forEach(url=>URL.revokeObjectURL(url));urls=[];}
  function stat(label,value){const box=el('div');box.append(el('small',label),el('strong',value));return box;}
  function renderTimeline(n,items){
    const isAudio=n.mode==='all'||n.mode==='events';
    $('reportAudio').hidden=!isAudio;
    $('soundTimeline').replaceChildren();
    if(!isAudio)return;
    const width=Math.max(1,n.ended-n.started), bins=Array(24).fill(0);
    for(const item of items){
      if(!item.detected||!Number.isFinite(item.started))continue;
      const i=Math.min(23,Math.max(0,Math.floor((item.started-n.started)/width*24)));
      bins[i]++;
    }
    const count=bins.reduce((total,v)=>total+v,0), max=Math.max(1,...bins);
    $('timelineSummary').textContent=count+' saved sound '+(count===1?'event':'events')+(n.state==='interrupted'?' · recording interrupted':'');
    $('timelineStart').textContent=clock(n.started);$('timelineEnd').textContent=clock(n.ended);
    $('soundTimeline').setAttribute('aria-label',count+' saved sound events between '+clock(n.started)+' and '+clock(n.ended));
    bins.forEach((count,i)=>{
      const bar=el('span',undefined,'timeline-bin'+(count?' has-events':''));
      bar.style.height=(count?Math.max(10,count/max*100):3)+'%';
      bar.title=clock(n.started+width*i/24)+' · '+count+' events';$('soundTimeline').append(bar);
    });
  }
  let category='';
  function renderCategories(items){
    const counts=new Map();
    for(const item of items)if(item.tag)counts.set(item.tag,(counts.get(item.tag)||0)+1);
    if(!counts.has(category))category='';
    const rail=$('categories');rail.replaceChildren();
    if(!counts.size)return;
    for(const [name,count] of [['',items.length],...counts]){
      const pill=el('button',(name||'All labels')+' · '+count);
      pill.setAttribute('aria-pressed',String(name===category));
      pill.onclick=()=>{category=name;clipLimit=30;renderClips();};
      rail.append(pill);
    }
  }

  // Only decode on demand. Native playback remains available for unsupported formats.
  async function drawWave(blob,audio,row){
    try{
      const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
      if(!Offline||blob.size>8000000)return;
      const decoded=await new Offline(1,1,16000).decodeAudioData(await blob.arrayBuffer());
      if(!audio.isConnected)return;
      const samples=decoded.getChannelData(0);
      const wave=el('div',undefined,'wave');
      const seek=el('input');seek.type='range';seek.min=0;seek.max=1000;seek.value=0;
      seek.setAttribute('aria-label','Seek in clip');
      const peaks=Array.from({length:72},(_,i)=>{
        let peak=0;
        for(let j=Math.floor(i*samples.length/72);j<Math.floor((i+1)*samples.length/72);j++)peak=Math.max(peak,Math.abs(samples[j]));
        return peak;
      });
      const max=Math.max(.001,...peaks);
      for(const peak of peaks){
        const bar=el('i');bar.style.height=Math.max(2,peak/max*36)+'px';wave.append(bar);
      }
      const length=()=>Number.isFinite(audio.duration)&&audio.duration>0?audio.duration:decoded.duration;
      seek.oninput=()=>{audio.currentTime=length()*Number(seek.value)/1000;};
      audio.addEventListener('timeupdate',()=>{
        seek.value=1000*audio.currentTime/length();
        wave.style.setProperty('--played',seek.value/10+'%');
      });
      wave.append(seek);row.insertBefore(wave,audio);
    }catch{/* The standard player handles codecs the browser cannot decode offline. */}
  }
  function renderClips(){
    revoke();$('clips').replaceChildren();
    const pool=reportItems.filter(item=>clipFilter==='all'||item.detected);
    renderCategories(pool);
    const filtered=pool.filter(item=>!category||item.tag===category);
    $('clipSummary').textContent=filtered.length+' '+(filtered.length===1?'clip':'clips');
    $('estimates').hidden=$('clipFilters').hidden=!reportItems.length;
    document.querySelectorAll('[data-clip-filter]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.clipFilter===clipFilter)));
    for(const item of filtered.slice(0,clipLimit)){
      const row=el('div',undefined,'clip');row.append(el('strong',clock(item.started)+' · '+Math.max(1,Math.round((item.ended-item.started)/1000))+' sec'),el('p',item.pattern||(item.detected?'Sound event':'Audio segment'),'muted'));
      if(!history.find(n=>n.id===item.nightId)?.native&&!native){
        const tag=el('select');
        tag.setAttribute('aria-label','Label sound at '+clock(item.started));
        tag.add(new Option('Add your label',''));
        for(const name of ['Snoring','Talking','Coughing','Movement','Breathing','Room noise','Other'])tag.add(new Option(name,name));
        tag.value=item.tag||'';
        tag.onchange=async()=>{
          tag.disabled=true;
          try{
            await tx(['clips'],'readwrite',t=>{
              const store=t.objectStore('clips'),req=store.get(item.id);
              req.onsuccess=()=>{if(!req.result){t.abort();return;}store.put({...req.result,tag:tag.value});};
            });
            item.tag=tag.value;
            if(tag.isConnected){
              if(category)renderClips();
              else renderCategories(pool);
            }
          }catch{tag.value=item.tag||'';row.append(el('p','Could not save label.'));}
          finally{tag.disabled=false;}
        };
        row.append(tag);
      }
      const button=el('button','Load & play','quiet compact listen');row.append(button);
      const error=el('p','','muted playback-error');error.hidden=true;row.append(error);
      button.onclick=async()=>{
        if(session||busy||stopping){notify('Stop recording before playing saved audio.');return;}
        button.disabled=true;error.hidden=true;
        const audio=document.createElement('audio');audio.controls=true;audio.preload='metadata';
        try{
          if(item.path&&native)audio.src=native.fileURL(item.path);
          else{
            const blob=await readClipAudio(item);
            // The report may have closed or a recording may have started during the read.
            if(!button.isConnected||session||busy||stopping)return;
            drawWave(blob,audio,row);
            const url=URL.createObjectURL(blob);urls.push(url);audio.src=url;
          }
          audio.addEventListener('play',()=>{if(playingAudio&&playingAudio!==audio)playingAudio.pause();playingAudio=audio;error.hidden=true;});
          audio.addEventListener('error',()=>{error.textContent='This clip could not be played. It may have been removed or damaged.';error.hidden=false;});
          button.replaceWith(audio);audio.play().catch(()=>{if(audio.isConnected){error.textContent='Playback did not start. Tap the audio play control to retry.';error.hidden=false;}});
        }catch{error.textContent='This local clip is unavailable.';error.hidden=false;}
        finally{button.disabled=false;}
      };
      $('clips').append(row);
    }
    if(!filtered.length)$('clips').append(el('p',reportItems.length?'No sound events saved for this night.':'No saved audio segments for this night.','muted'));
    $('moreClips').hidden=filtered.length<=clipLimit;
    $('moreClips').textContent='Show more clips ('+Math.max(0,filtered.length-clipLimit)+' remaining)';
  }
  async function showReport(id) {
    const n=history.find(item=>item.id===id);if(!n)return;
    revoke();selected=id;category='';$('categories').replaceChildren();
    for(const day of $('dates').children)day.setAttribute('aria-pressed',String(day.dataset.night===id));
    const token=++reportToken;reportItems=[];clipFilter='all';clipLimit=30;
    $('report').hidden=false;$('reportTitle').textContent=shortDate(n.started)+' report';
    $('sessions').hidden=true;
    $('dates').scrollIntoView({block:'start'});
    const hasAudio=n.mode==='all'||n.mode==='events';
    $('reportStats').replaceChildren(stat('Tracked time',duration(n.ended-n.started)),stat('Audio monitored',hasAudio?preciseDuration(n.audioMs):'Not recorded'),stat('Bedtime',clock(n.started)),stat('End time',clock(n.ended)));
    $('reportAudio').hidden=true;$('clipFilters').hidden=true;$('moreClips').hidden=true;$('clipSummary').textContent='';
    $('clips').replaceChildren(el('p','Loading audio…','muted'));
    try{
      const items=await clipsFor(id);if(selected!==id||reportToken!==token)return;
      reportItems=items.slice().sort((a,b)=>a.started-b.started);renderTimeline(n,reportItems);renderClips();
    }catch{if(reportToken===token)$('clips').replaceChildren(el('p','Could not load locally saved clips. Close and reopen this report to retry.','muted'));}
  }
  async function refresh(){
    const local=(await all()).filter(n=>n.state!=='active');
    const device=native?(await native.plugin.nights()).nights:[];
    history=local.concat(device).sort((a,b)=>b.started-a.started);
    $('dates').replaceChildren();
    for(const n of history.slice(0,31)){
      const day=el('button'),date=new Date(n.started);
      day.append(el('small',date.toLocaleDateString(undefined,{month:'short'})),el('strong',date.getDate()));
      day.dataset.night=n.id;
      day.setAttribute('aria-label',shortDate(n.started)+' '+clock(n.started));
      day.setAttribute('aria-pressed',String(selected===n.id));
      day.onclick=()=>showReport(n.id);
      $('dates').append(day);
    }
    $('sessions').replaceChildren();
    for(const n of history){
      const button=el('button',undefined,'history-item'); const meta=el('span');
      meta.append(el('strong',shortDate(n.started)),el('small',clock(n.started)+' – '+clock(n.ended)+' · '+(n.mode==='timer'?'Time only':n.mode==='manual'?'Manual log':n.clipCount+' audio clips')+(n.state==='interrupted'?' · Interrupted':'')));
      button.append(meta,el('span',duration(n.ended-n.started),'duration'));button.onclick=()=>showReport(n.id).catch(()=>notify('Could not load this report.'));$('sessions').append(button);
    }
    if(!history.length){const empty=el('div',undefined,'panel empty');empty.append(el('strong','Your sleep journal starts here'),el('p','Record tonight or add a previous sleep log.'));$('sessions').append(empty);}
    const recent=history.slice(0,7);$('logged').textContent=recent.length;
    $('average').textContent=recent.length?duration(recent.reduce((sum,n)=>sum+n.ended-n.started,0)/recent.length):'—';
    $('bars').replaceChildren();const max=Math.max(12*3600000,...recent.map(n=>n.ended-n.started));
    for(const n of recent.slice().reverse()){
      const row=el('div',undefined,'bar-row'),track=el('div',undefined,'bar-track'),bar=el('span');
      bar.style.width=Math.min(100,(n.ended-n.started)/max*100)+'%';track.append(bar);row.append(el('span',shortDate(n.started)),track,el('span',duration(n.ended-n.started)));$('bars').append(row);
    }
  }
  function closeReport(){
    $('sessions').hidden=false;
    for(const day of $('dates').children)day.setAttribute('aria-pressed','false');
    selected=null;reportToken++;reportItems=[];revoke();$('report').hidden=true;$('clips').replaceChildren();}
  document.querySelectorAll('[data-clip-filter]').forEach(button=>button.onclick=()=>{category='';clipFilter=button.dataset.clipFilter;clipLimit=30;renderClips();});
  $('moreClips').onclick=()=>{clipLimit+=30;renderClips();};
  $('start').onclick=()=>start($('mode').value);$('timer').onclick=()=>start('timer');$('stop').onclick=()=>stop();
  document.querySelectorAll('#back,.public-footer a').forEach(link=>link.addEventListener('click',e=>{if(session||busy||stopping){e.preventDefault();notify('Stop and save your session before leaving Earnly Sleep.');}}));
  document.querySelectorAll('[data-tab]').forEach(button=>button.onclick=()=>{
    document.querySelectorAll('[data-tab]').forEach(b=>{b.setAttribute('aria-pressed',String(b===button));$(b.dataset.tab).hidden=b!==button;});
    if(button.dataset.tab!=='journal')closeReport();
    document.querySelector('.section-tabs').scrollIntoView({block:'start'});
  });
  $('closeReport').onclick=closeReport;
  $('showManual').onclick=()=>{$('manualForm').hidden=false;$('manualError').textContent='';};
  $('cancelManual').onclick=()=>{$('manualForm').hidden=true;};
  $('manualForm').onsubmit=async e=>{
    e.preventDefault();if(session||busy)return;
    const started=+new Date($('manualStart').value),ended=+new Date($('manualEnd').value);
    if(!Number.isFinite(started)||!Number.isFinite(ended)||ended<=started||ended>Date.now()||ended-started>24*3600000){$('manualError').textContent='Choose a past bedtime and a later wake time, no more than 24 hours apart.';return;}
    try{await putNight({id:uid(),started,ended,lastSaved:ended,mode:'manual',clipCount:0,eventCount:0,audioMs:0,state:'saved'});$('manualForm').reset();$('manualForm').hidden=true;await refresh();}
    catch{$('manualError').textContent='Could not save the log. Check available storage.';}
  };
  $('deleteNight').onclick=async()=>{if(session||!selected||!confirm('Delete this night and all its recordings?'))return;try{if(history.find(n=>n.id===selected)?.native)await native.plugin.deleteNight({id:selected});else await eraseNight(selected);closeReport();await refresh();}catch{notify('Unable to delete this night.');}};
  $('deleteAll').onclick=async()=>{if(session||!confirm('Permanently delete all sleep logs and recordings stored here?'))return;try{if(native)await native.plugin.deleteAll();await tx(['nights','clips'],'readwrite',t=>{const store=t.objectStore('nights'),req=store.getAll();req.onsuccess=()=>{if(req.result.some(n=>n.state==='active'&&Date.now()-n.lastSaved<STALE_MS)){t.abort();return;}store.clear();t.objectStore('clips').clear();};});closeReport();await refresh();$('privacyNotice').textContent='All local sleep data deleted.';}catch{$('privacyNotice').textContent='Unable to delete sleep data. Stop any active recording in another tab first.';}};
  // Foreground-only preview. Never pretend a hidden or locked webview is still capturing.
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&session&&!session.native)void stop('Recording ended when this screen was hidden. The saved portion is in your journal.',true);});
  window.addEventListener('pagehide',()=>{if(session&&!session.native){try{recorder?.stop();}catch{}releaseAudio();}});
  window.addEventListener('beforeunload',e=>{if(session&&!session.native){e.preventDefault();e.returnValue='';}});
  async function syncNative(){
    if(!native||nativePoll||busy||stopping||document.hidden)return;
    nativePoll=true;
    try{
      const result=await native.plugin.status();
      if(busy||stopping)return;
      if(result.active && (!session||session.native)){
        if(!session){session=result.active;setUI(true);}
        const level=Math.round(result.level||0);$('meterBar').style.width=level+'%';document.querySelector('.meter').setAttribute('aria-valuenow',String(level));$('captureStatus').textContent='Native microphone active';
      }else if(session?.native){session=null;setUI(false);notify('Native recording ended. Review the saved portion in your journal.');await refresh();}
    }catch{ /* Do not claim the microphone is off if native status could not be read. */ if(session?.native)$('captureStatus').textContent='Checking microphone status…';}
    finally{nativePoll=false;}
  }
  tickTimer=setInterval(()=>{updateClock();void syncNative();if(session?.mode==='timer'&&Date.now()-session.lastSaved>=15000){session.lastSaved=Date.now();const timerNight=session,snapshot={...timerNight};pending=pending.then(async()=>{if(timerNight.storageFailed)return;await putNight(snapshot);lastCommitted=snapshot;}).catch(()=>{timerNight.storageFailed=true;if(session===timerNight)void stop('Unable to save the timer.',true);});}},1000);
  updateClock();
  $('start').disabled=true;$('timer').disabled=true;
  (async()=>{
    try{
      // Recover incomplete sessions; last checkpoint bounds the known tracked interval.
      const saved=await all();
      for(const n of saved.filter(n=>n.state==='active'&&Date.now()-n.lastSaved>=STALE_MS)){n.ended=Math.max(n.started,n.lastSaved||n.started);n.state='interrupted';await putNight(n);}
      await syncNative();await refresh();$('start').disabled=false;$('timer').disabled=false;
    }catch{notify('Local storage is unavailable in this browser. Sleep recording will not start until storage is available.');$('start').disabled=true;$('timer').disabled=true;}
  })();
})();
