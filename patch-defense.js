/* Spuddy Defense — phone and desktop controls. Campaign saves retain the v1
   schema. The local Crown Rush slot cannot replace a campaign or Cup run. */
(() => {
  'use strict';
  const E=SpuddyDefense, R=PatchRush, O=SpuddyDefenseOnline;
  const $=id=>document.getElementById(id), canvas=$('field'), art=SpuddyDefenseArt.create(canvas);
  const icons={
    crown:'M2 6l5 4 5-7 5 7 5-4-3 12H5z M5 21h14',
    shield:'M12 2l9 4v6c0 4-4 8-9 10-5-2-9-6-9-10V6z M8 12l3 3 5-6',
    bolt:'M14 2L4 14h7l-1 8 10-13h-7z',
    back:'M20 12H4m7-7-7 7 7 7',
    book:'M12 6C9 3 5 3 2 4v15q5-2 10 1 5-3 10-1V4q-6-2-10 2v14',
    ice:'M12 2v20M3 7l18 10M3 17 21 7M9 3l3 3 3-3M9 21l3-3 3 3M3 10l4-1-1-4m12 14-1-4 4-1M3 14l4 1-1 4M18 5l-1 4 4 1',
    eye:'M2 12Q12-4 22 12 12 28 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    drop:'M12 2C9 7 5 10 5 14a7 7 0 0 0 14 0c0-4-4-7-7-12z',
    volume:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q6 7 0 14',
    mute:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
    gem:'M6 4h12l4 6-10 11L2 10zM2 10h20M12 4 8 10l4 11 4-11z',
    sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
    star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
    cup:'M6 3h12v5q0 7-6 7T6 8zM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v5m-5 1h10',
    coin:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 7l3 5-3 5-3-5z',
    heart:'M12 21 3 12C-2 4 7 0 12 7c5-7 14-3 9 5z',
    flag:'M5 22V3c6-4 8 5 15 1v10c-7 4-9-5-15-1',
    pause:'M6 4h4v16H6zM14 4h4v16h-4z',
    play:'M6 3v18l14-9z', lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3',
    info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.3',
    target:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M2 12h5m10 0h5M12 2v5m0 10v5'
  };
  function icon(name) {
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    if(['heart','pause','play','star','bolt','flag'].includes(name))svg.style.fill='currentColor';
    const path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d',icons[name]);svg.append(path);
    return svg;
  }
  document.querySelectorAll('[data-icon]').forEach(el=>el.replaceWith(icon(el.dataset.icon)));
  function textEl(tag,text,cls) {
    const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;
  }
  const mapById=id=>E.MAPS.find(m=>m.id===id);
  const enemyById=Object.fromEntries(E.ENEMIES.map(d=>[d.id,d]));
  const rushState=s=>s.challenge?.kind==='rush';
  let game=E.create(),online=O.session(),scope='guest',profile,chosen='meadows',rush=true;
  let saved=null,rushSave=null,active=false,paused=false,loading=false,cloudReady=false;
  let credited=0,creditedKills,creditedBosses=0,selection=null,placing=null,preview=null;
  let speed=1,auto=false,autoAt=0,acc=0,last=0,clock=0,uiTime=0,seenKills=0;
  let focusBefore,toastTimer,bannerTimer,soundOn=true,audio,lastPop=0,lastShot=0;
  const pointers=new Map();
  const key=()=>'earnly-spuddy-defense-v1:'+scope;
  const currentSave=()=>rush?rushSave:saved;
  function soundIcon(){
    $('sound').replaceChildren(icon(soundOn?'volume':'mute'));
    $('sound').setAttribute('aria-pressed',String(soundOn));
  }
  function read(){
    let d;
    try {d=JSON.parse(localStorage.getItem(key()));} catch {}
    if(d?.version!==1)d={};
    profile={xp:0,best:{},mastery:Array(8).fill(0),bosses:0,wins:0,achievements:[],challenges:{},rushBest:{},...d.profile};
    const live=v=>v?.snapshot&&mapById(v.snapshot.map)&&['build','wave'].includes(v.snapshot.phase);
    saved=live(d.run)&&!rushState(d.run.snapshot)?d.run:null;
    rushSave=live(d.rush)&&rushState(d.rush.snapshot)?d.rush:null;
    rush=d.lastMode==='rush';
    const resume=currentSave()?.snapshot;
    if(resume&&mapById(resume.map))chosen=resume.map;
    try{soundOn=localStorage.getItem('spuddy-defense-sound')!=='off';}catch{}
    soundIcon();
  }
  function bestWave(){return Math.max(0,...Object.values(profile.best).map(v=>Number(v.wave)||0),...Object.values(profile.challenges).map(v=>Number(v)||0));}
  function persist(){
    if(active){
      const done=['won','lost'].includes(game.state.phase);
      const run=done?null:{snapshot:game.snapshot(),credited,creditedKills:creditedKills.slice(),creditedBosses};
      if(rushState(game.state))rushSave=run;
      else {if(run)run.online=online.data();saved=run;}
    }
    try{
      localStorage.setItem(key(),JSON.stringify({version:1,profile,run:saved,rush:rushSave,lastMode:rush?'rush':'campaign'}));
      return true;
    }catch{toast('Device storage full. Keep this game open and try again.');return false;}
  }
  function save(){credit();return persist();}
  function credit(){
    const s=game.state,isRush=rushState(s);
    if(s.completed>credited) {
      if(!isRush)PatchCup.finish(s);
      profile.xp+=(s.completed-credited)*25;credited=s.completed;
    }
    for(let i=0;i<8;i++){
      profile.mastery[i]+=Math.max(0,s.mastery[i]-creditedKills[i]);creditedKills[i]=s.mastery[i];
    }
    profile.bosses+=Math.max(0,s.bosses-creditedBosses);creditedBosses=s.bosses;
    const table=isRush?profile.rushBest:profile.best,k=isRush?s.map:s.map+':'+s.mode,old=table[k];
    if(!old||s.completed>old.wave||(s.completed===old.wave&&(isRush?s.lives>old.lives:s.kills>old.kills)))
      table[k]={wave:s.completed,kills:s.kills,lives:s.lives};
    if(isRush)return;
    const id='win:'+s.seed+':'+s.map+':'+s.mode+':'+(s.challenge?.id||'');
    if(s.phase==='won'&&!profile.achievements.includes(id)){
      profile.wins++;profile.achievements.push(id);if(profile.achievements.length>500)profile.achievements.shift();
    }
    if(s.challenge)profile.challenges[s.challenge.id]=Math.max(profile.challenges[s.challenge.id]||0,s.completed);
  }
  function toast(message){
    $('toast').textContent=message;$('toast').classList.add('show');clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2400);
  }
  function banner(message){
    clearTimeout(bannerTimer);$('waveBanner').textContent=message;$('waveBanner').classList.add('show');
    bannerTimer=setTimeout(()=>$('waveBanner').classList.remove('show'),1650);
  }
  function tone(kind) {
    if(!soundOn)return;
    try{
      audio=audio||new(window.AudioContext||window.webkitAudioContext)();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
      const note=(start,end,duration,delay=0,type='sine',volume=.032)=>{
        const t=audio.currentTime+delay,o=audio.createOscillator(),g=audio.createGain();
        o.connect(g);g.connect(audio.destination);o.type=type;
        o.frequency.setValueAtTime(start,t);o.frequency.exponentialRampToValueAtTime(end,t+duration);
        g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(volume,t+.008);
        g.gain.exponentialRampToValueAtTime(.0001,t+duration);o.start(t);o.stop(t+duration+.01);
      };
      if(kind==='clear'||kind==='upgrade'||kind==='won'){
        (kind==='won'?[392,494,587,784,988,1175]:kind==='clear'?[392,523,659,784]:[587,880]).forEach((v,i)=>note(v,v,.36,i*.083,'triangle',.065));
      }else if(kind==='lose'){[330,262,196,131].forEach((v,i)=>note(v,v*.8,.42,i*.14,'triangle',.06));}
      else if(kind==='pop')note(410+game.state.kills%5*45,1120,.095,0,'sine',.022);
      else if(kind==='boom')note(135,38,.24,0,'triangle',.065);
      else if(kind==='zap')note(830,175,.11,0,'triangle',.022);
      else if(kind==='ice')[740,988,1175,1480].forEach((v,i)=>note(v,v*1.04,.54,i*.065));
      else if(kind==='boss'){note(130,95,.62,0,'triangle',.07);note(196,130,.72,.22,'triangle',.07);}
      else {note(330,495,.115);note(660,660,.13,.065);}
    }catch{}
  }
  function toggleSound(){
    soundOn=!soundOn;try{localStorage.setItem('spuddy-defense-sound',soundOn?'on':'off');}catch{}
    soundIcon();tone('place');
  }
  function dialog(title,body,buttons,eyebrow='SPUDDY DEFENSE'){
    if($('dialog').hidden)focusBefore=document.activeElement;
    $('dialogTitle').textContent=title;$('dialogEyebrow').textContent=eyebrow;
    $('dialogBody').replaceChildren(typeof body==='string'?textEl('p',body):body);
    $('dialogButtons').replaceChildren();
    for(const [label,fn,style]of buttons){
      const b=textEl('button',label,style||'secondary');b.onclick=fn;$('dialogButtons').append(b);
    }
    $('dialog').hidden=false;document.body.classList.add('inDialog');
    const box=$('dialog').firstElementChild;box.scrollTop=0;
    requestAnimationFrame(()=>box.querySelector('button')?.focus({preventScroll:true}));
  }
  function closeDialog(){
    $('dialog').hidden=true;document.body.classList.remove('inDialog');
    if(focusBefore?.isConnected)focusBefore.focus({preventScroll:true});focusBefore=null;
  }
  function menu(){
    active=false;paused=false;$('game').hidden=true;$('menu').hidden=false;
    document.body.classList.remove('playing');closeDialog();renderMenu();persist();
  }
  const thumbs=new Map();
  function thumbnail(m){
    if(!thumbs.has(m.id)){
      const v=document.createElement('canvas');v.width=288;v.height=180;
      const c=v.getContext('2d');c.scale(.3,.3);PatchWorlds.paint(c,m,0);PatchWorlds.animate(c,m,0,0,true);
      thumbs.set(m.id,v);
    }
    return thumbs.get(m.id);
  }
  function renderMenu(){
    const max=bestWave(),level=1+Math.floor(Math.sqrt(profile.xp/100)),next=level*level*100;
    $('levelBadge').replaceChildren(icon('star'),'Level '+level);
    $('xpFill').style.width=(100*(profile.xp-(level-1)**2*100)/(next-(level-1)**2*100))+'%';
    $('xp').textContent=profile.xp.toLocaleString()+' / '+next.toLocaleString()+' XP';
    $('rush').setAttribute('aria-pressed',rush);$('classic').setAttribute('aria-pressed',!rush);
    if(!rush&&mapById(chosen).unlock>max)chosen='meadows';
    $('mission').textContent=rush?'12 waves · 3 boss fights · Pick a relic every 3 waves':'Survive the waves to unlock maps and harder modes.';
    $('campaignOptions').hidden=rush;
    $('mapTitle').textContent=mapById(chosen).name;
    $('mapList').replaceChildren();
    for(const m of E.MAPS){
      const b=document.createElement('button'),locked=!rush&&max<m.unlock;
      b.className='map-choice';b.setAttribute('aria-label',m.name+(locked?' · reach wave '+m.unlock:''));
      b.setAttribute('aria-pressed',String(chosen===m.id));b.title=m.name+' · '+m.subtitle;
      b.append(thumbnail(m));
      if(locked){
        const tag=textEl('span','','lock');tag.append(icon('lock'),String(m.unlock));b.append(tag);
      }else if(rush&&profile.rushBest[m.id]?.wave===R.goal)b.append(icon('crown'));
      b.onclick=()=>{
        if(locked){toast('Clear wave '+m.unlock+' in Campaign to unlock '+m.name+'.');return;}
        chosen=m.id;renderMenu();$('mapList').children[E.MAPS.indexOf(m)].focus({preventScroll:true});
      };
      $('mapList').append(b);
    }
    for(const opt of $('mode').options){
      const m=E.MODES[opt.value];opt.disabled=max<m.unlock;
      opt.textContent=m.name+' · '+(Number.isFinite(m.waves)?m.waves+' waves':'no wave limit')+(opt.disabled?' (reach '+m.unlock+')':'');
    }
    if($('mode').selectedOptions[0]?.disabled)$('mode').value='normal';
    const best=rush?profile.rushBest[chosen]:profile.best[chosen+':'+$('mode').value];
    $('mapBest').textContent=best?.wave?'Best wave '+best.wave+' · '+(rush&&best.wave===R.goal?best.lives+' lives saved':best.kills.toLocaleString()+' pops'):mapById(chosen).subtitle;
    $('play').replaceChildren(icon('play'),rush?'Play Crown Rush':'Start campaign');
    const run=currentSave()?.snapshot;
    $('continue').hidden=!run;
    if(run)$('continue').textContent='Resume · '+mapById(run.map)?.name+' · Wave '+run.wave;
    for(const k of ['daily','weekly']){
      const ch=E.challenge(k);
      $(k+'Title').textContent=({swift:'Speedy Gloops',sturdy:'Tougher Gloops',budget:'Tight budget'}[ch.modifier])+' · '+ch.goal+' waves';
      $(k).title=mapById(ch.map).name;
    }
    $('accountStatus').textContent=rush?'Crown Rush saves separately on this device.':cloudReady?'Signed in · Verified cloud saves available.':'Free play · Progress saves on this device.';
  }
  function portrait(type,foe=false){
    const v=document.createElement('canvas');v.width=v.height=128;
    (foe?PatchGloops.portrait:PatchCrewPortrait)(v.getContext('2d'),type,64,64,122);return v;
  }
  function setupShop(){
    $('towerList').replaceChildren();
    E.TOWERS.forEach((t,i)=>{
      const b=textEl('button','','tower-choice');b.dataset.type=i;b.style.setProperty('--tint',t.color);
      b.setAttribute('aria-label',t.name+' · '+t.cost+' Spud Cash');
      b.append(portrait(i),textEl('strong',t.short),textEl('small','$'+t.cost));
      b.onclick=()=>{placing=i;selection=null;preview=null;renderSelection();tone('place');};
      $('towerList').append(b);
    });
  }
  function clearSelection(){selection=placing=preview=null;renderSelection();}
  const selected=()=>game.state.towers.find(t=>t.id===selection);
  function renderSelection(){
    const s=game.state,t=selected();
    if(!t&&placing===null){$('shop').hidden=false;$('selection').hidden=true;return;}
    const type=t?t.type:placing,d=E.TOWERS[type],st=E.stats(t||{type,a:0,b:0});
    $('shop').hidden=true;$('selection').hidden=false;
    $('selectedName').textContent=d.name;$('selectedDescription').textContent=d.description;
    $('selectedStats').textContent=Math.round(st.damage)+' dmg · '+Math.round(st.range)+' range · '+(t?t.kills+' pops':(1/st.rate).toFixed(1)+'/sec');
    const ctx=$('unit').getContext('2d');ctx.clearRect(0,0,120,120);PatchCrewPortrait(ctx,type,60,60,116);
    $('placementControls').hidden=!!t;$('upgradeControls').hidden=!t;
    if(!t){
      const valid=preview&&game.canPlace(preview.x,preview.y),enough=s.money>=d.cost;
      $('confirmPlace').disabled=!valid||!enough;$('confirmPlace').textContent='Place · $'+d.cost;
      $('placementHint').textContent=!enough?'Need $'+(d.cost-s.money)+' more. Pop Gloops to earn cash.':!preview?'Tap open ground to check your range.':!valid?'Move off the road and clear of trees or towers.':'Tap again to move, or confirm below.';
      return;
    }
    $('target').value=t.target;
    for(const path of ['a','b']){
      const a=path==='a',b=$(a?'upgradeA':'upgradeB'),n=t[path],locked=n>=2&&t[a?'b':'a']>=3;
      const price=E.upgradeCost(t,path),next=n<3&&E.stats({...t,[path]:n+1});
      const changes=n>=3||locked?'':a?'Damage '+Math.round(st.damage)+' → '+Math.round(next.damage)+(next.pierce&&!st.pierce?' + pierce':'')+(st.slow?' + chill':''):
        'Range '+Math.round(st.range)+' → '+Math.round(next.range)+(next.detect&&!st.detect?' + reveal':'')+(st.kind==='arc'?' · '+next.chain+' links':'');
      b.replaceChildren(textEl('strong',n>=3?'Path complete':locked?'Other path chosen':d.paths[a?0:1][n]),
        textEl('span',n>=3?'★★★':locked?'Tier 2 limit':'Tier '+(n+1)+' · $'+price),textEl('small',changes));
      b.title=d.effect[a?0:1];b.disabled=n>=3||locked||s.money<price;
    }
    $('sell').textContent='Sell · $'+Math.floor(t.spent*.7);
  }
  let forecast,forecastNumber,selectionKey='';
  function updateHUD(){
    const s=game.state,build=s.phase==='build',n=build?s.wave+1:s.wave;
    if(n!==forecastNumber){
      forecastNumber=n;forecast=rush?R.forecast(n):E.wavePlan(n,s.seed);
      const boss=forecast.types.find(id=>enemyById[id].boss);
      const foe=boss||forecast.types.slice().sort((a,b)=>enemyById[b].hp-enemyById[a].hp)[0];
      const c=$('scout').getContext('2d');c.clearRect(0,0,84,84);
      PatchGloops.portrait(c,foe,42,42,81);
    }
    $('money').textContent=s.money.toLocaleString();$('lives').textContent=s.lives;
    $('wave').textContent=s.wave+' / '+(s.challenge?.goal||(Number.isFinite(E.MODES[s.mode].waves)?E.MODES[s.mode].waves:'∞'));
    $('nextWave').disabled=!build;
    const remain=s.queue.length+s.enemies.length;
    $('nextWave').textContent=build?(auto?'Auto in '+Math.max(1,Math.ceil((autoAt-performance.now())/1000))+'s':'Start wave '+n):remain+' left';
    $('nextWave').style.setProperty('--done',build?'0%':Math.max(0,100-s.queue.length/forecast.types.length*100)+'%');
    const first=build&&!s.towers.length&&!s.wave;
    $('waveHeading').textContent=first?'Choose a tower below':(build?'Next · ':'Wave '+s.wave+' · ')+forecast.pattern;
    $('waveTip').textContent=first?'Then tap open ground to place it.':forecast.tip;
    $('towerList').querySelectorAll('button').forEach(b=>b.classList.toggle('unaffordable',s.money<E.TOWERS[Number(b.dataset.type)].cost));
    const boss=s.enemies.find(e=>enemyById[e.type].boss);
    $('bossBar').hidden=!boss;
    if(boss){
      $('bossName').textContent=enemyById[boss.type].name+' · Phase '+(boss.stage+1)+(boss.shield>0?' · Shielded':'');
      $('bossHealth').style.width=Math.max(0,boss.hp/boss.maxHp*100)+'%';
    }
    if(rush){
      const ice=s.freezeUntil-s.tick;
      $('freeze').disabled=build||!s.enemies.length||s.charge<100;
      $('freeze').style.setProperty('--charge',s.charge+'%');
      $('powerState').textContent=ice>0?Math.ceil(ice/30)+'s':s.charge>=100?'Blizzard':Math.floor(s.charge)+'%';
      $('relicCount').textContent=s.relics.length;
    }
    if(placing!==null||selection!==null){
      const t=selected(),k=[s.money,selection,t?.kills,placing].join('/');
      if(k!==selectionKey){renderSelection();selectionKey=k;}
    }
  }
  function cmd(action){
    if(!active||paused||!game.action(action))return false;
    if(!rush){PatchCup.record(game.state,action);online.record(action);}
    save();updateHUD();return true;
  }
  function wave(){
    if(game.state.phase!=='build'||paused)return;
    if(cmd({kind:'wave'})){
      const boss=forecast.types.find(id=>enemyById[id].boss);
      tone(boss?'boss':'place');
      banner('Wave '+game.state.wave+' · '+(boss?enemyById[boss].name:forecast.pattern));
    }
  }
  function startWave(){
    if(!game.state.towers.length&&game.state.phase==='build'){
      auto=false;$('auto').textContent='Auto';$('auto').setAttribute('aria-pressed','false');
      dialog('Send the wave undefended?','Pick a tower and tap open ground to build before the Gloops arrive.',[
        ['Build first',closeDialog,'primary'],['Send wave anyway',()=>{closeDialog();wave();}]]);
    }else wave();
  }
  const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0]||1;
  async function begin(options,restore=null){
    if(loading)return;
    loading=true;$('play').disabled=true;
    const local=restore?rushState(restore.snapshot):options.rush;
    try{
      let nextGame,nextOnline;
      if(restore){
        const s=restore.snapshot;
        nextGame=local?R.create(s):E.create(s);nextGame.restore(s);
        nextOnline=O.session(local?null:restore.online);
      }else if(local){
        nextGame=R.create(options);nextOnline=O.session();
      }else{
        let ticket=null;
        try{
          ticket=await Promise.race([O.start(options),new Promise((_,reject)=>setTimeout(()=>reject(Error('TIMEOUT')),5000))]);
        }catch{cloudReady=false;}
        nextGame=E.create(ticket?{map:ticket.map,mode:ticket.mode,seed:ticket.seed,challenge:ticket.challenge}:options);
        nextOnline=O.session(ticket?{ticket}:null);
      }
      game=nextGame;online=nextOnline;rush=local;active=true;paused=false;
      const s=game.state;
      credited=restore?.credited??s.completed;creditedKills=restore?.creditedKills?.slice()||s.mastery.slice();creditedBosses=restore?.creditedBosses??s.bosses;
      speed=1;auto=false;autoAt=0;acc=last=clock=0;seenKills=s.kills;
      forecastNumber=null;pointers.clear();art.reset();
      $('game').classList.toggle('rush',rush);
      $('waveBanner').classList.remove('show');$('toast').classList.remove('show');
      window.EarnlyPlayHistory?.mark('spuddyDefense');
      $('menu').hidden=true;$('game').hidden=false;document.body.classList.add('playing');closeDialog();
      $('mapName').textContent=game.map.name;
      $('difficultyLabel').textContent=rush?'CROWN RUSH':s.challenge?s.challenge.kind.toUpperCase()+' CHALLENGE':E.MODES[s.mode].name.toUpperCase();
      $('speed').textContent='1×';$('auto').textContent='Auto';$('auto').setAttribute('aria-pressed','false');
      $('freeze').hidden=$('kit').hidden=!rush;
      setupShop();clearSelection();updateHUD();save();tone('place');
      if(rush&&R.draft(s))draft();
      else if(restore)banner('Defense resumed');
    }catch(error){
      console.error('Spuddy Defense could not start',error);
      toast('Could not load this defense. Your save has been kept.');
    }finally{loading=false;$('play').disabled=false;}
  }
  function askStart(challenge=null){
    const local=rush&&!challenge;
    const options={rush:local,map:challenge?.map||chosen,mode:challenge?.mode||$('mode').value,seed:challenge?.seed||seed(),challenge};
    if(local?rushSave:saved){
      dialog('Start a new defense?',local?'This replaces your saved Crown Rush. Campaign progress stays.':'This replaces the saved campaign or challenge. Your unlocks and Crown Rush stay.',[
        ['Start new defense',()=>begin(options),'primary'],['Keep my saved match',closeDialog]]);
    }else begin(options);
  }
  function hold(){
    paused=true;pointers.clear();acc=0;save();online.flush().then(persist).catch(()=>{});
  }
  function resume(){
    closeDialog();paused=false;last=0;autoAt=performance.now()+3000;
  }
  function leave(){
    if(!save()){toast('Could not save. Free up some device storage before leaving.');return;}
    menu();toast('Defense saved.');
  }
  function pause(){
    if(!active||paused||['lost','won'].includes(game.state.phase))return;
    hold();pauseDialog();
  }
  function pauseDialog(){
    const s=game.state;
    dialog('Game paused',game.map.name+' · '+s.kills+' pops · '+s.lives+' lives',[
      ['Keep defending',resume,'primary'],['Sound '+(soundOn?'on':'off'),()=>{toggleSound();pauseDialog();}],
      ['Field guide',()=>guide(pauseDialog)],['Save & return to menu',leave],
      ['Restart this match',()=>dialog('A fresh start?','Your records and permanent progress stay.',[
        ['Restart',()=>begin({map:s.map,mode:s.mode,seed:s.seed,challenge:s.challenge,rush}),'primary'],['Back',pauseDialog]])],
      ['Return to Games',()=>{if(save())location.href='games.html';}]
    ],rush?'CROWN RUSH':'SPUDDY DEFENSE');
  }
  function result(){
    paused=true;save();
    const s=game.state,body=document.createElement('div'),won=s.phase==='won';
    body.append(textEl('p',won?(rush?'You defeated the Queen with '+s.lives+' lives left.':'The patch is yours. Try a new map or a harder difficulty.'):'Try upgrading a Laser near a bend. Set it to Strongest and use Frost to keep tough targets in range.'));
    const stats=textEl('div','','result-grid');
    for(const [v,l]of [[s.completed,'WAVES'],[s.kills,'POPS'],[s.bosses,'BOSSES']]){
      const d=document.createElement('div');d.append(textEl('b',v.toLocaleString()),textEl('small',l));stats.append(d);
    }
    body.append(stats);
    const best=s.towers.slice().sort((a,b)=>b.kills-a.kills)[0];
    if(best)body.append(entry(portrait(best.type),'Top defender · '+E.TOWERS[best.type].name,best.kills+' pops'));
    const status=textEl('p',online.status().verified?'Verifying your defense…':'Saved on this device · No Arcade Coins awarded.');
    body.append(status);
    dialog(won?'Patch protected!':'The Gloops got through',body,[
      ['Play again',()=>begin({map:s.map,mode:s.mode,seed:s.challenge&&!rush?s.seed:seed(),challenge:s.challenge,rush}),'primary'],
      ['Choose a new patch',menu]
    ],rush?'CROWN RUSH':'SPUDDY DEFENSE');
    tone(won?'won':'lose');
    const session=online;
    if(session.status().verified)session.flush().then(()=>{
      status.textContent='Verified · '+session.status().earned+' Arcade Coins earned.';persist();
    }).catch(()=>{status.textContent='Saved here. Coin verification is waiting for a connection.';persist();});
  }
  function entry(image,title,detail){
    const row=textEl('div','','entry'),label=document.createElement('div');
    label.append(textEl('strong',title),textEl('small',detail));row.append(image,label);return row;
  }
  function draft(){
    const s=game.state,choices=R.draft(s);
    if(!choices)return;
    hold();
    const body=textEl('div','','draft');
    body.append(textEl('p','Choose one bonus for the rest of this run.'));
    for(const r of choices){
      const b=document.createElement('button');
      b.append(entry(icon(r.icon),r.name,r.detail));
      b.onclick=()=>{
        if(!game.action({kind:'relic',id:r.id}))return;
        save();resume();updateHUD();tone('upgrade');banner(r.name+' equipped');
      };
      body.append(b);
    }
    dialog('Pick a relic',body,[['Save & return to menu',leave]],'WAVE '+s.completed+' CLEARED');
  }
  function kit(){
    hold();
    const body=document.createElement('div');
    body.append(entry(icon('ice'),'Blizzard','Freeze the whole lane for '+(game.state.relics.includes('winter')?6:4)+' seconds. Pops and battle time refill it.'));
    body.append(textEl('p','Pick a relic after waves 3, 6 and 9.'));
    for(const id of game.state.relics){
      const r=R.items.find(it=>it.id===id);body.append(entry(icon(r.icon),r.name,r.detail));
    }
    dialog('Your powers',body,[['Keep defending',resume,'primary']],'CROWN RUSH');
  }
  function scout(){
    hold();
    const body=document.createElement('div'),counts=new Map();
    for(const id of forecast.types)counts.set(id,(counts.get(id)||0)+1);
    body.append(textEl('p',forecast.tip));
    for(const [id,count] of counts){
      const d=enemyById[id];body.append(entry(portrait(id,true),d.name+' × '+count,d.tip));
    }
    dialog('Wave '+forecastNumber+' · '+forecast.pattern,body,[['Back to battle',resume,'primary']],'WAVE SCOUT');
  }
  function guide(back){
    const body=document.createElement('div');
    body.append(textEl('p','Pick a defender, tap open ground, then confirm. White circles show reach. Tap a built tower to upgrade or change targets. Pinch to zoom and drag to pan.'),
      textEl('p','In Crown Rush, freeze the lane with Blizzard and choose a relic every three waves. Stop the bosses on waves 4, 8 and 12. A single boss can take all 20 lives.'),
      textEl('p','Campaign and daily or weekly challenges share a save. Crown Rush has its own. Select Campaign for map unlocks and Endless mode.'),
      textEl('h3','Your squad'));
    E.TOWERS.forEach((d,i)=>body.append(entry(portrait(i),d.name+' · $'+d.cost,d.description)));
    body.append(textEl('h3','Meet the Gloops'));
    for(const d of E.ENEMIES)body.append(entry(portrait(d.id,true),d.name+' · '+d.lives+(d.lives>1?' lives':' life'),d.tip));
    dialog('Field guide',body,[['Back',back,'primary']]);
    const dismiss=textEl('button','×','guide-close');dismiss.setAttribute('aria-label','Close field guide');
    dismiss.onclick=back;body.prepend(dismiss);
  }
 function records(){const body=document.createElement('div');body.append(textEl('p','Level '+(1+Math.floor(Math.sqrt(profile.xp/100)))+' · '+profile.xp+' XP · '+profile.bosses+' bosses defeated'));for(const m of E.MAPS){const row=document.createElement('div');row.className='record-row';row.append(textEl('span',m.name),textEl('strong','Best wave '+Math.max(0,...Object.entries(profile.best).filter(([k])=>k.startsWith(m.id+':')).map(([,v])=>v.wave))));body.append(row);}body.append(textEl('h3','Crown Rush'));
  for(const m of E.MAPS){
    const r=profile.rushBest[m.id],row=textEl('div','','record-row');
    row.append(textEl('span',m.name),textEl('strong',r?.wave===R.goal?r.lives+' lives saved':'Wave '+(r?.wave||0)));body.append(row);
  }
  body.append(textEl('h3','Tower mastery'));E.TOWERS.forEach((t,i)=>{const row=document.createElement('div');row.className='record-row';row.append(textEl('span',t.name),textEl('small',profile.mastery[i]+' pops · rank '+(1+Math.floor(Math.sqrt(profile.mastery[i]/100)))));body.append(row);});body.append(textEl('h3','Achievements'));for(const [name,desc,done]of [['First stand','Clear wave 10',bestWave()>=10],['Boss of the patch','Defeat your first boss',profile.bosses>0],['Full squad','Pop 100 Gloops with every tower',profile.mastery.every(v=>v>=100)],['Patch protector','Win a campaign',profile.wins>0],['Century spud','Clear wave 100',bestWave()>=100],['Daily defender','Complete a daily challenge',Object.entries(profile.challenges).some(([k,v])=>k.startsWith('daily:')&&v>=20)],['Weekly legend','Complete a weekly challenge',Object.entries(profile.challenges).some(([k,v])=>k.startsWith('weekly:')&&v>=50)]])body.append(textEl('div',(done?'✓ ':'○ ')+name+' · '+desc,'achievement'+(done?' done':'')));dialog('Field notes',body,[['Back to the patch',closeDialog,'primary']]);}
 async function leaders(){
   const challenge=E.challenge('weekly'), best=PatchCup.read();
   const body=document.createElement('div'), standings=document.createElement('div'), status=textEl('p','Loading world standings…');
   body.append(textEl('h3',E.MAPS.find(m=>m.id===challenge.map).name+' · Weekly Patch Cup'),textEl('p','Defend the first five waves of the weekly challenge. Rank by waves cleared, then lives protected, then Spud Cash saved. Tied records share a rank.'),status,standings);
   const actions=[['Play this week’s patch',()=>{closeDialog();askStart(challenge);},'primary']];
   if(best?.week===challenge.id){
     body.append(textEl('p','Your best here · Wave '+best.waves+' · '+best.lives+' lives · $'+best.cash));
     actions.push(['Post my best',()=>refresh('submit')]);
   }
   actions.push(['Back',closeDialog]);dialog('World leaderboard',body,actions);
   let serial=0;
   async function refresh(action){
     const ticket=++serial;status.textContent=action==='submit'?'Verifying your defense…':'Loading world standings…';
     try{const entries=await PatchCup.request(action,best);if(ticket!==serial)return;
       standings.replaceChildren();status.textContent=action==='submit'?'Your best is posted.':entries.length?'World top 50':'Be the first defender on this week’s board.';
       for(const row of entries){const item=textEl('div','','record-row');item.append(textEl('strong','#'+row.position+' '+row.username),textEl('span','Wave '+row.waves+' · '+row.lives+' lives · $'+row.cash));standings.append(item);}
     }catch(error){if(ticket===serial)status.textContent=error.message;}
   }
   refresh('list');
 }
  function tap(v){
    if(placing!==null){
      preview={...v,type:placing};
      // A tap on the outside of a suggested circle can land just inside the road.
      if(!game.canPlace(v.x,v.y)){
        const snap=art.nearHint(v);
        if(snap&&game.canPlace(snap.x,snap.y))preview={x:snap.x,y:snap.y,type:placing};
      }
      renderSelection();return;
    }
    const dist=t=>Math.hypot(t.x-v.x,t.y-v.y);
    const t=game.state.towers.filter(t=>dist(t)<36).sort((a,b)=>dist(a)-dist(b))[0];
    selection=t?.id||null;renderSelection();
  }
  let pinch=0;
  const distance=()=>{
    const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y);
  };
  canvas.addEventListener('pointerdown',e=>{
    if(!active||paused||!$('dialog').hidden||pointers.size>=2)return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false});
    if(pointers.size===2){pinch=distance();for(const p of pointers.values())p.moved=true;}
  });
  canvas.addEventListener('pointermove',e=>{
    const p=pointers.get(e.pointerId);if(!p)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
    if(pointers.size===2){
      const d=distance(),[a,b]=pointers.values();
      if(pinch>0)art.zoom(art.zoomLevel*(d/pinch-1),(a.x+b.x)/2,(a.y+b.y)/2);
      pinch=d;
    }else{
      if(Math.hypot(p.x-p.startX,p.y-p.startY)>8)p.moved=true;
      if(p.moved)art.pan(dx,dy);
    }
  });
  canvas.addEventListener('pointerup',e=>{
    const p=pointers.get(e.pointerId);pointers.delete(e.pointerId);
    if(p&&!p.moved&&!paused)tap(art.point(e.clientX,e.clientY));
  });
  canvas.addEventListener('pointercancel',e=>pointers.delete(e.pointerId));
  $('confirmPlace').onclick=()=>{
    if(preview&&cmd({kind:'place',type:placing,x:preview.x,y:preview.y})){
      art.celebrate(preview);tone('place');clearSelection();
    }
  };
  $('closeSelection').onclick=$('cancelPlace').onclick=clearSelection;
  for(const path of ['a','b'])$('upgrade'+path.toUpperCase()).onclick=()=>{
    if(cmd({kind:'upgrade',id:selection,path})){renderSelection();art.celebrate(selected());tone('upgrade');}
  };
  $('target').onchange=()=>cmd({kind:'target',id:selection,value:$('target').value});
  $('sell').onclick=()=>{
    const t=selected();if(!t)return;
    hold();dialog('Sell '+E.TOWERS[t.type].name+'?','Recover $'+Math.floor(t.spent*.7)+' Spud Cash (70% of your investment).',[
      ['Sell tower',()=>{resume();cmd({kind:'sell',id:t.id});clearSelection();},'primary'],['Keep tower',resume]]);
  };
  $('rush').onclick=()=>{rush=true;renderMenu();};
  $('classic').onclick=()=>{rush=false;renderMenu();};
  $('play').onclick=()=>askStart();$('continue').onclick=()=>begin({},currentSave());$('mode').onchange=renderMenu;
  $('daily').onclick=()=>askStart(E.challenge('daily'));$('weekly').onclick=()=>askStart(E.challenge('weekly'));
  $('guide').onclick=()=>guide(closeDialog);$('records').onclick=records;$('leaderboards').onclick=leaders;
  $('pause').onclick=pause;$('nextWave').onclick=startWave;$('intel').onclick=scout;$('kit').onclick=kit;
  $('freeze').onclick=()=>{if(cmd({kind:'freeze'})){tone('ice');banner('Blizzard!');}};
  $('speed').onclick=()=>{speed=speed%3+1;$('speed').textContent=speed+'×';};
  $('auto').onclick=()=>{
    auto=!auto;$('auto').textContent=auto?'Auto ✓':'Auto';$('auto').setAttribute('aria-pressed',String(auto));
    autoAt=performance.now()+3000;updateHUD();
  };
  $('zoomIn').onclick=()=>art.zoom(.5);$('zoomOut').onclick=()=>art.zoom(-.5);$('sound').onclick=toggleSound;
  document.addEventListener('keydown',e=>{
    if(!$('dialog').hidden){
      if(e.key==='Tab'){
        const focusable=$('dialog').querySelectorAll('button,a,select'),first=focusable[0],last=focusable[focusable.length-1];
        if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
      }
      return;
    }
    if(!active)return;
    if(e.key==='Escape')selection||placing!==null?clearSelection():pause();
    if(e.code==='Space'&&!['BUTTON','SELECT'].includes(document.activeElement.tagName)){e.preventDefault();startWave();}
    if(e.key.toLowerCase()==='f'&&rush&&!e.ctrlKey&&!e.metaKey)$('freeze').click();
  });
  window.addEventListener('blur',()=>{if(document.activeElement?.tagName!=='SELECT')pause();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  window.addEventListener('pagehide',()=>{if(active)save();});window.addEventListener('defense-verified',()=>persist());
  window.addEventListener('defense-account-change',()=>{
    if(active)save();active=false;paused=true;
    dialog('Account changed','Reload to open this account’s own progress.',[['Reload',()=>location.reload(),'primary']]);
  });
  function frame(time){
    requestAnimationFrame(frame);if(!active||paused||!$('dialog').hidden)return;
    const dt=last?Math.min(.12,(time-last)/1000):0;last=time;clock+=dt;
    const s=game.state,inWave=s.phase==='wave',lives=s.lives;
    acc+=dt*speed*(rush && placing!==null ? .4 : 1);
    while(acc>=E.DT){
      if(s.phase==='wave'){game.step();online.tick();}
      acc-=E.DT;
    }
    if(inWave&&s.phase!=='wave'){
      if(s.phase==='build'){
        save();online.flush().catch(()=>{});autoAt=time+3000;tone('clear');
        if(rush&&R.draft(s))draft();
        else banner('Wave '+s.completed+' clear  +$'+(65+Math.floor(s.wave*2.5)+(rush?100+s.wave*15:0)));
      }else result();
    }
    if(!paused&&auto&&s.phase==='build'&&time>=autoAt)startWave();
    if(!paused&&s.kills>seenKills&&time-lastPop>100){tone('pop');lastPop=time;seenKills=s.kills;}
    if(!paused&&inWave&&time-lastShot>195){
      const shot=s.effects.find(f=>f.life>=10&&['mortar','blast','arc','laser'].includes(f.kind));
      if(shot){tone(['mortar','blast'].includes(shot.kind)?'boom':'zap');lastShot=time;}
    }
    if(s.lives<lives&&!paused)banner('−'+(lives-s.lives)+' lives');
    if(time-uiTime>110||inWave&&s.phase!=='wave'){updateHUD();uiTime=time;}
    art.render(game,{selected:selected(),placement:preview,dt,clock,hints:placing!==null&&!preview});
  }
 async function init(){try{scope=await O.identity()||'guest';}catch{}read();renderMenu();requestAnimationFrame(frame);try{const r=await O.profile();if(r){cloudReady=true;profile.xp=Math.max(profile.xp,r.profile?.xp||0);profile.bosses=Math.max(profile.bosses,r.profile?.bosses||0);for(const [k,v]of Object.entries(r.profile?.best||{}))if(!profile.best[k]||v.wave>profile.best[k].wave)profile.best[k]=v;for(let i=0;i<8;i++)profile.mastery[i]=Math.max(profile.mastery[i],r.profile?.mastery?.[i]||0);profile.wins=Math.max(profile.wins,r.profile?.wins||0);for(const [k,v]of Object.entries(r.profile?.challenges||{}))profile.challenges[k]=Math.max(profile.challenges[k]||0,v);if(!active&&!saved&&r.run?.snapshot&&!r.run.finished)saved={snapshot:r.run.snapshot,online:{ticket:{...r.run,userId:scope},sequence:r.run.sequence,earned:r.run.earned},credited:r.run.snapshot.completed,creditedKills:r.run.snapshot.mastery,creditedBosses:r.run.snapshot.bosses};renderMenu();persist();}}catch{} }
 init();
})();
