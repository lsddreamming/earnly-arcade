// One composition order for the studio, profile, and world ranks.
(() => {
  const layers=['backpack','avatar','outfit','jewelry','shoes','eyes','brows','nose','mouth','marks','hair','face','beard','head','weapon','pet','frame','pose','effect'];
  const defaults={eyes:['eyes-classic','Bright Eyes'],brows:['brows-classic','Friendly Brows'],nose:['nose-classic','Button Nose'],mouth:['mouth-smile','Classic Smile'],marks:['marks-natural','Natural Dimples'],hair:['hair-sprout','Just a Sprout']};
  const bodies=new Set(['cyber-starter','neon-phantom','vortex-mech','astra-prime','russet-potato','cream-potato','rose-potato']);
  function compose(equipped={}) {
    const parts={...equipped};
    // Legacy bare looks keep their baked-in face. Facial choices or headwear use
    // separate layers so features do not double up and sprouts can fit under hats.
    if(bodies.has(parts.avatar?.id)&&(Object.keys(defaults).some(slot=>parts[slot]) || (parts.head && parts.head.id !== 'no-headwear'))) {
      for(const [slot,[id,name]] of Object.entries(defaults))
        parts[slot] ||= {id,name,slot,imageUrl:'cosmetic-'+id+'.svg'};
      if (['arcade-cap','ribbed-beanie','sun-crown','boardwalk-cap','nova-crown'].includes(parts.head?.id) && parts.hair?.id === 'hair-sprout') delete parts.hair;
      if (['nose-classic','nose-round','nose-tiny','nose-freckle'].includes(parts.nose?.id))
        parts.nose={...parts.nose,imageUrl:'cosmetic-'+parts.nose.id+'-'+parts.avatar.id+'.svg'};
      parts.avatar={...parts.avatar,imageUrl:'cosmetic-'+parts.avatar.id+'-body.svg'};
    }
    return layers.map(slot=>parts[slot]).filter(Boolean);
  }
  // Snow gear is worn over the player's own Spuddy, in place of everyday clothes.
  const snowSlots=['snowboard','snowjacket','snowtrail'];
  function composeSnow(equipped={},focus='snowjacket') {
    const base=Object.fromEntries(['avatar','shoes','eyes','brows','nose','mouth','marks','face','beard'].map(slot=>[slot,equipped[slot]]).filter(([,item])=>item));
    const gear=slot=>equipped[slot] || {id:'no-'+slot,name:'Default '+slot,slot,imageUrl:'cosmetic-no-'+slot+'.svg'};
    const bald=compose({...base,head:{id:'ribbed-beanie'}}).filter(item=>item.slot!=='head'&&item.slot!=='hair'&&item.imageUrl);
    return [...(focus==='snowjacket'?[]:[gear(focus)]),...bald,gear('snowjacket')];
  }
  window.EarnlyPotatoRig={layers,compose,snowSlots,composeSnow};
})();
