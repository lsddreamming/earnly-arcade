/* Crown Rush is local only. It shares placement, upgrades and combat with the
   shipped simulation, but never produces a Cup replay or a reward ticket. */
(function (E) {
  'use strict';
  const waves = [
    ['First light', 'pip zip pip pip', 3, 'Build a Sprayer and Cannon near a bend.'],
    ['Double trouble', 'split zip pip pip puff', 3, 'Leave a backup for the little ones inside.'],
    ['Iron parade', 'tin pip zip puff', 5, 'Heavy hits punch through armor.'],
    ['King Wobble', 'puff split zip pip', 4, 'Target Strongest to focus the King.', 'king'],
    ['Spring thaw', 'moss dash zip split', 5, 'Burst down healers before they recover.'],
    ['Bubble wrap', 'bubble pip split bubble zip', 5, 'Arc Coils shred shields.'],
    ['Night shift', 'ghost puff moss dash', 7, 'Build Frost, Laser or Arc to spot ghosts.'],
    ['Royal convoy', 'tin bubble dash zip nest', 5, 'Keep a freeze ready for the royal sprint.', 'king'],
    ['Hatch day', 'nest moss split dash zip', 6, 'Chain and splash hits clear the hatchlings.'],
    ['Heavy metal', 'chrome bubble tin zip', 7, 'Pair shield breakers with piercing fire.'],
    ['Violet veil', 'phantom ghost dash nest bubble', 7, 'Stack detectors at bends to stop regenerators.'],
    ['Queen Glimmer', 'chrome dash nest phantom bubble', 6, 'Focus the Queen and clean up her escort.', 'queen']
  ];
  const drafts = [
    [
      ['bounty','Gold rush','Earn $4 extra per pop.','coin'],
      ['speed','Hot engines','Every weapon recharges 20% faster.','bolt'],
      ['winter','Long winter','Blizzard lasts 2s longer and charges 50% faster.','ice']
    ],[
      ['break','Shield breaker','Gloops enter with no shields. Boss phase shields still work.','shield'],
      ['spot','Searchlights','All towers can target hidden Gloops.','eye'],
      ['dash','Sticky road','Slow fast movers by 40%, including the King’s helpers.','drop']
    ],[
      ['rally','Last stand','All towers recharge twice as fast in the final third of the lane.','bolt'],
      ['royal','Kingslayer','The last boss enters with 45% less health.','crown'],
      ['chest','War chest','Collect $1,500 now for one last shopping spree.','coin']
    ]
  ].map(group => group.map(([id,name,detail,icon])=>({id,name,detail,icon})));
  const defs = Object.fromEntries(E.ENEMIES.map(d=>[d.id,d]));
  const goal = waves.length;
  function forecast(n) {
    const [pattern,line,repeat,tip,boss] = waves[Math.min(goal,n)-1];
    const types = Array(repeat).fill(line.split(' ')).flat();
    if (boss) types.splice(Math.floor(types.length*.42),0,boss);
    return {pattern,types,tip,boss};
  }
  function draft(s) {
    if(s.phase==='build' && s.completed && s.completed%3===0 && s.relics.length<s.completed/3)
      return drafts[s.completed/3-1];
    return null;
  }
  function create(options) {
    const game=E.create({map:options.map,mode:'normal',seed:options.seed,challenge:{kind:'rush',goal}});
    Object.assign(game.state,{money:720,lives:20,relics:[],charge:100,freezeUntil:0});
    const has=id=>game.state.relics.includes(id);
    // Keep the shared Campaign/Cup engine unmodified. Its spawn function appends
    // one unit at a time, then fires towers, and filter() preserves this subclass.
    // This covers both queued enemies and children spawned from other Gloops.
    class RushLane extends Array {
      push(e) {
        const s=game.state, boss=defs[e.type].boss;
        const growth=boss ? ({4:.88,8:2.5,12:5}[s.wave]||1)
          : 1+Math.pow(s.wave-1,1.5)*.046+Math.pow(Math.max(0,s.wave-4),2)*.055;
        const mult=growth*(boss&&has('royal') ? .55 : 1);
        e.maxHp*=mult;
        e.hp*=mult;
        e.shield=has('break')?0:e.shield*growth;
        if(has('spot'))e.revealedUntil=s.tick+2;
        if(has('dash')&&defs[e.type].speed>=90){e.slow=.6;e.slowUntil=s.tick+1;}
        return super.push(withBlizzard(e));
      }
    }
    function withBlizzard(e) {
      // Lock distance during Blizzard, leaving regular Frost slows and timers
      // intact. JSON saves store only the numeric distance, not this accessor.
      let distance=e.d;
      Object.defineProperty(e,'d',{
        enumerable:true, configurable:true,
        get(){return distance;},
        set(next){if(game.state.tick>game.state.freezeUntil)distance=next;}
      });
      return e;
    }
    game.state.enemies=new RushLane();
    function action(a) {
      const s=game.state, choices=draft(s);
      if (choices) {
        if (a.kind!=='relic'||!choices.some(r=>r.id===a.id)) return false;
        s.relics.push(a.id);
        if(a.id==='chest') s.money+=1500;
        return true;
      }
      if(a.kind==='freeze') {
        if(s.phase!=='wave'||s.charge<100||!s.enemies.length) return false;
        s.charge=0;
        s.freezeUntil=s.tick+(has('winter')?180:120);
        return true;
      }
      if(!game.action(a)) return false;
      if(a.kind==='wave') s.queue=forecast(s.wave).types;
      return true;
    }
    function step() {
      const s=game.state;
      if(s.phase!=='wave')return;
      const kills=s.kills, queue=s.queue.length;
      const frozen=s.tick<s.freezeUntil;
      const rally=has('rally') && s.enemies.some(e=>e.d>game.geometry.length*2/3);
      for(const t of s.towers) {
        if(t.cooldown>0) t.cooldown-=E.DT*((rally?1:0)+(has('speed') ? .2:0));
      }
      for(const e of s.enemies) {
        if(has('spot'))e.revealedUntil=s.tick+2;
        // Reapply auras each tick without erasing a Frost tower's longer slow.
        if (e.slowUntil<=s.tick) {
          e.slow=has('dash')&&defs[e.type].speed>=90 ? .6:1;
          e.slowUntil=s.tick+1;
        }
      }
      game.step();
      if(queue>s.queue.length) s.spawnTick=s.tick+Math.max(7,15-Math.floor(s.wave*.75));
      if(has('bounty'))s.money+=4*(s.kills-kills);
      if(!frozen) s.charge=Math.min(100,s.charge+(E.DT*3+(s.kills-kills)*1.7)*(has('winter')?1.5:1));
      if(s.phase==='build')s.money+=100+s.wave*15;
    }
    function restore(v) {
      if(v?.challenge?.kind!=='rush'||v.challenge.goal!==goal||v.wave>goal||
         !Number.isFinite(v.charge)||v.charge<0||v.charge>100||!Number.isInteger(v.freezeUntil)||
         !Array.isArray(v.relics)||v.relics.length>Math.floor(v.completed/3)||
         !v.relics.every((id,i)=>drafts[i]?.some(r=>r.id===id)))throw Error('INVALID_RUSH');
      const s=game.restore(v);
      // Restored units have already been scaled and may have taken damage.
      s.enemies=new RushLane(...s.enemies.map(withBlizzard));
      return s;
    }
    return {get state(){return game.state;},map:game.map,geometry:game.geometry,
      canPlace:game.canPlace,snapshot:game.snapshot,restore,step,action};
  }
  globalThis.PatchRush={goal,forecast,create,draft,items:drafts.flat()};
})(globalThis.SpuddyDefense);
