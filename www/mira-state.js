// All Mira state belongs to this browser. No Earnly account, server writes or analytics.
(function (root) {
  'use strict';
  const key = 'earnly.mira.loft.v1';
  const day = date => [date.getFullYear(), ...[date.getMonth()+1,date.getDate()].map(x=>String(x).padStart(2,'0'))].join('-');
  const fresh = () => ({
    adult:false, saved:false, complete:false,
    profile:{name:'Mira',gender:'woman',role:'friend',style:'thoughtful',values:['kindness','curiosity'],
      lang:'en',skin:'honey',hair:'espresso',outfit:'midnight',decor:['plant','lamp'],pet:'',voice:'',hologram:false},
    messages:[], memories:[], diary:[], moods:[], owned:['plant','lamp'], stars:25, rewards:{},
    notifications:{enabled:false,from:'22:00',to:'08:00',last:0}, lastActive:Date.now()
  });
  const goods = {lamp:10,poster:15,sofa:20,cat:30,plant:0};
  const quests = {check:5,chat:5,journal:10,game:10};
  function adult(value, now=new Date()) {
    if(!/^\d{4}-\d\d-\d\d$/.test(value)) return false;
    const [year,month,d]=value.split('-').map(Number);
    const birth=new Date(year,month-1,d);
    return year>=1900 && day(birth)===value && new Date(year+18,month-1,d)<=now;
  }
  function quiet({from,to},now=new Date()) {
    if(![from,to].every(x=>/^([01]\d|2[0-3]):[0-5]\d$/.test(x)))return true;
    const time=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
    return from===to || (from<to ? time>=from && time<to : time>=from || time<to);
  }
  function due(s,now=new Date()) {
    const n=s.notifications;
    return s.complete && n.enabled && !quiet(n,now) && now.getTime()-Math.max(s.lastActive,n.last)>=86400000;
  }
  function award(s,quest,now=new Date()){
    const today=day(now);
    if(!Object.hasOwn(quests,quest)||s.rewards[quest]===today)return 0;
    s.rewards[quest]=today;
    s.stars+=quests[quest];
    return quests[quest];
  }
  function equip(s,item){
    if(!Object.hasOwn(goods,item))return false;
    if(!s.owned.includes(item)){
      if(s.stars<goods[item])return false;
      s.stars-=goods[item]; s.owned.push(item);
    }
    const p=s.profile;
    if(item==='cat')p.pet=p.pet?'':'cat';
    else if(p.decor.includes(item))p.decor=p.decor.filter(x=>x!==item);
    else p.decor.push(item);
    return true;
  }
  // Persist only with explicit opt-in. Photos and transient call state never serialize.
  function read(unlock=false){
    for(const source of ['localStorage','sessionStorage']){
      try{
        if(!unlock&&root[source].getItem(key+'.lock'))return fresh();
        const s=JSON.parse(root[source].getItem(key));
        if(!s?.adult || !s.complete || !s.profile?.name || !Array.isArray(s.messages) ||
          !Array.isArray(s.memories) || !Array.isArray(s.diary) || !Array.isArray(s.profile?.values) ||
          s.saved!==(source==='localStorage'))continue;
        return {...fresh(),...s};
      }catch{}
    }
    return fresh();
  }
  function write(s){
    if(!s.complete || !s.adult)return false;
    const data={...s,messages:s.messages.filter(m=>!m.photo).slice(-200),
      diary:s.diary.slice(-90),memories:s.memories.slice(-100),moods:s.moods.slice(-90)};
    try{
      root[s.saved?'localStorage':'sessionStorage'].setItem(key,JSON.stringify(data));
      if(s.saved)root.sessionStorage.removeItem(key);
      return true;
    }catch{ return false; }
  }
  function lock(){
    for(const source of ['sessionStorage','localStorage']){
      try{if(root[source].getItem(key))root[source].setItem(key+'.lock','1');}catch{}
    }
  }
  function clear(){
    let cleared=true;
    for(const source of ['localStorage','sessionStorage']){
      try{
        root[source].removeItem(key);root[source].removeItem(key+'.lock');
        root[source].removeItem('earnly.mira.preferences.v1');
      }catch{ cleared=false; }
    }
    return cleared;
  }
  const api={fresh,read,write,lock,clear,key,adult,day,quiet,due,award,quests,goods,equip};
  if(typeof module==='object')module.exports=api;
  else root.MiraState=api;
})(globalThis);
