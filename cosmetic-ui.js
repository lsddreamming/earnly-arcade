// Shared integration for the existing Profile and World Ranks pages.
(() => {
  const endpoint='https://zdwziebtbpuolusztede.supabase.co/functions/v1/avatars/api';
  let user=null, generation=0;
  const layers=window.EarnlyPotatoRig.layers;
  function character(equipped){const root=element('span','cosmetic-portrait-rig');for(const item of window.EarnlyPotatoRig.compose(equipped))root.append(portrait(item));return root;}
  const element=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text!==undefined)n.textContent=text;return n;};
  function portrait(item){const img=element('img');img.src=new URL(item.imageUrl,location.href).href;img.alt=item.name;return img;}
  const dialog=element('dialog','cosmetic-player-dialog');
  dialog.setAttribute('aria-label','Player profile');
  document.body.append(dialog);
  function paint(){
    if(!user){
      for(const id of ['profileAvatar','myAvatar']){const root=document.getElementById(id);if(root?.classList.contains('cosmetic-profile-avatar')){if(id==='profileAvatar'&&window.paintStarterSpud){root.replaceChildren();window.paintStarterSpud();continue;}root.classList.remove('cosmetic-profile-avatar');root.textContent=typeof Arcade!=='undefined'?Arcade.profileIcon():'🎮';}}
      return false;
    }
    for(const id of ['profileAvatar','myAvatar']){
      const root=document.getElementById(id);if(!root)continue;
      root.replaceChildren(character(user.equipped));root.classList.add('cosmetic-profile-avatar');
    }
    return true;
  }
  async function sync(){
    const stamp=++generation;
    try{
      const session=await window.EarnlyCloud?.session();
      if(!session){user=null;paint();return;}
      const response=await fetch(endpoint+'/me',{headers:{Authorization:'Bearer '+session.access_token}});
      if(!response.ok)return;
      const data=await response.json();if(stamp!==generation)return;
      user=data.user;paint();window.dispatchEvent(new CustomEvent('earnly-spud-user',{detail:user}));
    }catch{}
  }
  async function openProfile(username,game='snake'){
    const stamp=++generation;
    try{
      const response=await fetch(endpoint+'/user/'+encodeURIComponent(username)+'?game='+encodeURIComponent(game));
      const data=await response.json();if(!response.ok)throw new Error(data.error?.message||'Could not load player.');
      if(stamp!==generation)return;
      const p=data.profile;
      dialog.replaceChildren();
      const close=element('button','cosmetic-close','×');close.type='button';close.setAttribute('aria-label','Close player profile');close.onclick=()=>dialog.close();
      const stage=element('div','cosmetic-card-character '+p.equippedAvatar.rarity);
      for(const item of window.EarnlyPotatoRig.compose(p.equipped))stage.append(portrait(item));
      const name=element('h2','','@'+p.username);name.id='cosmetic-player-name';dialog.setAttribute('aria-labelledby',name.id);
      const stats=element('dl','cosmetic-card-stats');
      const values=[['World rank',p.rank?'#'+p.rank:'Unranked'],['High score',BigInt(p.highScore).toLocaleString()],['Games recorded',BigInt(p.gamesPlayed).toLocaleString()],['Skins owned',String(p.totalSkinsUnlocked)]];
      for(const [label,value] of values){const row=element('div');row.append(element('dt','',label),element('dd','',value));stats.append(row);}
      dialog.append(close,stage,name,element('p','cosmetic-card-rarity',p.equippedAvatar.rarity.toUpperCase()+' · '+p.game),stats);
      const outfit=element('p','cosmetic-card-loadout',layers.filter(slot=>slot!=='avatar').map(slot=>p.equipped[slot]?.name).filter(Boolean).join(' · '));dialog.append(outfit);
      if(!dialog.open)dialog.showModal();
    }catch(error){(typeof Arcade!=="undefined"?Arcade:null)?.toast?.(error.message||'Could not open profile.');}
  }
  dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
  document.addEventListener('click',event=>{const button=event.target.closest('.leader-profile-link,.leader-avatar[data-username]');if(button)openProfile(button.dataset.username,document.getElementById('gameSelect')?.value||'snake');});
  for(const event of ['earnly-cloud-ready','earnly-cloud-auth-change','earnly-cloud-synced'])window.addEventListener(event,sync);
  for(const event of ['earnly-data-change','earnly-server-rewards-synced'])window.addEventListener(event,()=>setTimeout(paint,0));
  window.EarnlyCosmetics={sync,paint,openProfile};
  if(window.EarnlyCloud)sync();
})();
