// Only used by private street customization. The cinematic shader remains
// identical for all established non-workshop/replay callers.
export function streetFxFragment(source){
 const swap=(a,b)=>{
   if(source.split(a).length!==2)throw Error('Street FX anchor drift: '+a);
   source=source.replace(a,b);
 };
 swap('uniform vec4 livery, rivalInfo, rivalPos[3];','uniform vec4 livery, rivalInfo, rivalPos[3];\nuniform vec4 streetFx;');
 swap('  if(M==30. || M==32.){',`  // Two short, world-anchored exhaust jets; geometry comes from the actual
  // outlet centres. Smooth edges and taper instead of flashing sprites.
  if(M==33.){
    float u=clamp(C.x,0.,1.);
    float side=abs(C.y*2.-1.);
    float reach=.69+.15*sin(t*14.+C.z*5.)+.075*sin(t*29.+C.z*9.);
    float fire=(1.-smoothstep(reach-.21,reach,u))*(1.-smoothstep(.31,1.,side));
    float core=(1.-smoothstep(.12,.64,u))*(1.-smoothstep(.1,.64,side));
    vec3 heat=mix(vec3(1.,.37,.055),vec3(.16,.58,1.),core);
    heat=mix(heat,vec3(.95,.98,1.),core*core*.60);
    gl_FragColor=vec4(heat,fire*(.30+.43*core));return;
  }
  if(M==30. || M==32.){`);
 swap('col+=vec3(.018,.43,.94)*scatter*night*(.82+.18*patches);',`col+=streetFx.rgb*scatter*night*(.82+.18*patches);
      if(streetFx.w>.5){
        vec2 exhaustGap=vec2(abs(driver.x)-.564,driver.y+2.34);
        float hot=exp(-sq(exhaustGap.x*3.1)-sq(exhaustGap.y*1.9));
        col+=vec3(.42,.14,.035)*hot*(.18+.39*wet)*night;
      }`);
 // Wet asphalt, not a uniformly polished floor: world-locked shallow pools
 // with a damp margin and filtered micro-roughness. Restrict this shader
 // branch to the existing road mirror pass; dry/non-road paths stay exact.
 swap('float pool=smoothstep(.14,1.,film+.24*rough.x);\n          pool=mix(pool,.42,smoothstep(.12,.81,footprint));\n          ripple+=(1.-.89*pool)*rough*vec2(.0045,.021);\n          shine=.145+.335*pool;',`float basin=.67*noise2(P.xz*.235+vec2(31.,19.))+.33*patches;
          float distant=smoothstep(.25,1.4,footprint);
          float feather=.065+.12*distant;
          float pool=smoothstep(.54-feather,.54+feather,basin);
          pool=mix(pool,.38,distant);
          float margin=smoothstep(.38,.58,basin)*(1.-pool)*(1.-distant);
          // Dry-textured high spots retain local asphalt structure while
          // lower pools resolve a clearer virtual-camera reflection.
          col*=1.-.16*pool-.07*margin;
          ripple+=(1.-.90*pool)*rough*vec2(.006,.029);
          float grazing=pow(1.-clamp(eye.y,0.,1.),3.);
          shine=.065+.09*grazing+pool*(.21+.17*grazing);
          // Rain impacts in shallow road pools. Each metre cell holds a
          // full wavelet, with a new centre after a zero-amplitude reset.
          // The 4096-second clock wraps at an identical impact sequence.
          if(pool>.05 && footprint<.125){
            vec2 rainCell=floor(P.xz);
            float clock=t+hash(rainCell+vec2(41.,29.));
            float phase=fract(clock);
            float seed=hash(rainCell+vec2(mod(floor(clock),64.),7.));
            vec2 drop=fract(P.xz)-.5-.38*(vec2(seed,fract(13.7*seed))-.5);
            float radius=length(drop);
            float width=.019+.25*footprint;
            float band=(radius-.024-.265*phase)/width;
            float crest=1.-smoothstep(.18,1.,abs(band));
            float trough=1.-smoothstep(.18,1.,abs(band+1.12));
            float strength=smoothstep(0.,.09,phase)*(1.-smoothstep(.26,.84,phase));
            strength*=smoothstep(.05,.82,pool)*(1.-iron)*(1.-smoothstep(.03,.125,footprint));
            float slope=(crest-.72*trough)*strength;
            vec2 radial=drop/max(.025,radius);
            ripple+=vec2(dot(radial,vec2(eye.z,-eye.x)),dot(radial,eye.xz))*slope*vec2(.007,.019);
            col+=vec3(.067,.087,.106)*slope;
          }`);
 // The otherwise bare harbor service apron represents cast concrete slabs.
 // Only the light-colored harbor land sheet is affected; road, paint,
 // water, buildings, distant dark ground and Performance remain unchanged.
 // One existing pavement grain and patch sample supply aggregate and damp
 // variation. World-scale joints soften with pixel footprint, not time.
 swap('      if(M==3.)col*=.91+.15*patches;',`      if(M==8. && C.r>.38 && P.x<=355. && mode.w>.5){
        vec2 slabGrid=P.xz/vec2(5.8,7.4);
        float row=floor(slabGrid.y);
        slabGrid.x+=.5*mod(row,2.);
        vec2 slabCell=floor(slabGrid);
        vec2 slabEdge=min(fract(slabGrid),1.-fract(slabGrid))*vec2(5.8,7.4);
        float jointDist=min(slabEdge.x,slabEdge.y);
        float resolve=1.-smoothstep(.14,.83,footprint);
        float softness=clamp(.48*footprint,.022,.28);
        float seam=1.-smoothstep(.045-softness*.32,.045+softness,jointDist);
        float edgeWeather=(1.-smoothstep(.11,.31,jointDist))*(1.-seam);
        float slabTone=hash(slabCell+vec2(23.,19.));
        float damp=smoothstep(.31,.79,patches);
        // Subtle mineral mottling and damp dirt collect in the seams.
        // Keep relief tonal only, with no false raised obstacle or cast shadow.
        col*=1.+(.14*(slabTone-.5)-.10*edgeWeather-.30*seam)*resolve;
        col*=.93+.11*patches-.10*wet*damp;
        col+=vec3(.065,.054,.041)*grain.y*resolve*(1.-.55*wet);
      }
      if(M==3.)col*=.91+.15*patches;`);
 // Worn but legible original road paint. This is the existing material 9
 // on lane lines, shoulders and zebra stripes; world noise never changes
 // the paint's shape, collision, or navigation. Resolve coarse abrasion as
 // grain, not random dark pixels, and average it away down the road.
 swap('      if(M==9.)col*=.96+.09*grain.y;',`      if(M==9.){
        col*=.96+.09*grain.y;
        if(mode.w>.5){
          float paintResolve=1.-smoothstep(.035,.24,footprint);
          float wearResolve=1.-smoothstep(.13,.70,footprint);
          float paintWear=smoothstep(.38,.76,patches);
          float exposed=smoothstep(.43,.76,noise2(P.xz*7.8+vec2(13.,67.)));
          float chip=paintWear*exposed*paintResolve;
          // Resolved chips alone remove at most 22%; broader wear adds up to 10%.
          // Keep distant markings bright, with character at close range.
          col*=1.-.10*paintWear*wearResolve-.22*chip;
          col+=C*.055*grain.x*paintResolve*(1.-wet*.78);
          // Slight wet paint sheen without an extra sample or uniform.
          col*=1.-.045*wet*paintWear*wearResolve;
        }
      }`);
 // Industrial cladding: wall-locked galvanized panel weathering and
 // riveted overlaps on vertical material 7. Fade tiny fasteners with
 // projected footprint, preserve the original low preset and roof faces.
 swap('  if(M==10.){',`  if(M==7. && abs(n.y)<.3 && mode.w>.5){
    float fp=2.*dist/max(1.,env.y*lens.y*abs(dot(n,eye)));
    float closeSteel=1.-smoothstep(.025,.19,fp);
    float sheetDetail=1.-smoothstep(.12,.68,fp);
    vec2 sheet=wall/vec2(2.4,3.15);
    vec2 cell=floor(sheet);
    vec2 uv=fract(sheet);
    float tone=hash(cell+vec2(floor((abs(n.x)>.5?P.x:P.z)*.41),17.));
    float seamV=min(uv.x,1.-uv.x)*2.4;
    float seamH=min(uv.y,1.-uv.y)*3.15;
    float vertOverlap=1.-smoothstep(.025,.10,seamV);
    float horizOverlap=1.-smoothstep(.025,.10,seamH);
    float edgeLight=smoothstep(.025,.055,seamV)*(1.-smoothstep(.07,.13,seamV));
    float rivetX=min(abs(uv.x-.045),abs(uv.x-.955))*2.4;
    float rivetY=abs(fract(wall.y/.53)-.5)*.53;
    float rivet=1.-smoothstep(.025,.057,length(vec2(rivetX,rivetY)));
    float runoff=noise2(wall*vec2(2.4,.22));
    float drip=smoothstep(.52,.76,runoff)*(.30+.70*(1.-smoothstep(1.,11.,P.y)));
    // Larger uneven paint tones survive the distance filter. Short
    // gray bolt heads and darker laps read as serviceable sheet steel.
    base*=1.+sheetDetail*(.24*(tone-.5)-.21*max(vertOverlap,horizOverlap)-.17*drip);
    base+=vec3(.115,.126,.128)*edgeLight*closeSteel;
    base=mix(base,vec3(.32,.35,.35),rivet*closeSteel*.66);
    base+=vec3(.115,.058,.023)*drip*sheetDetail*(1.-wet*.34);
    base*=1.-.085*wet*drip*sheetDetail;
  }
  if(M==10.){`);
 // The existing ground lamps should illuminate nearby upright objects,
 // not stop at the curb. Two body-locked cones with a dipped cutoff
 // continue onto loading doors, walls and guard posts. No shadow map:
 // this is an approximate local direct response, not occlusion-aware light.
 swap('  col=mix(col,base*emit,min(emit,1.));',`  col=mix(col,base*emit,min(emit,1.));
  if(mode.w>.5 && night>.5 && mode.x<1.5 && abs(n.y)<.42
     && (M==0. || M==5. || M==7. || M==10. || M==19.)
     && driver.y>2.0 && driver.y<27. && P.y<1.45){
    float reach=driver.y-1.9;
    float headWidth=.29+.135*reach;
    float cut=.84-.012*reach;
    float upper=1.-smoothstep(cut-.085,cut+.085,P.y);
    float vertical=upper*smoothstep(.12,.44,P.y)*(1.-smoothstep(.84,1.45,P.y));
    float twin=exp(-sq((driver.x-.54)/headWidth))+exp(-sq((driver.x+.54)/headWidth));
    float distanceGain=smoothstep(.14,1.4,reach)*(1.-smoothstep(10.,27.,reach))/(1.+.075*reach+.009*sq(reach));
    vec3 toCar=vec3(vehicle.x-P.x,.65-P.y,vehicle.y-P.z);
    float incidence=max(0.,dot(n,toCar*inversesqrt(max(.01,dot(toCar,toCar)))));
    // Neutral cool-white direct contribution scaled by surface albedo.
    // Damp walls scatter slightly less diffuse light; cap the overlap.
    float energy=min(1.,twin*.81)*vertical*distanceGain*incidence*(1.-.19*wet);
    col+=vec3(.67,.76,.87)*(.14+.86*base)*energy;
  }`);
 // Ground-bound wet light response in the same six-lamp loop already
 // used by the renderer. A virtual reflected luminaire projects to the
 // ground plane; its footprint stretches radially at shallow view angles.
 // A small resolved wetness modulation uses the existing pavement noise.
 // No light list, buffer, sampler or additional render pass.
 swap('  if(night>.5 && M<13. && mode.x<.5) {',`  if(night>.5 && M<13. && mode.x<.5) {
    bool wetLampRoad=M==3. && mode.w>.5 && wet>.0 && camera.y>.1;
    float wetLampTexture=wetLampRoad?mix(.52,1.,noise2(P.xz*.91)):0.;
    float virtualHeight=max(.1,camera.y)+7.53;`);
 swap('      if(nearest>0. && nearest<dist+1.) {',`      if(wetLampRoad && abs(lamps[i].z)>.001){
        vec2 lampRay=lamps[i].xy-camera.xz;
        float lampDistance=length(lampRay);
        vec2 axis=lampRay/max(.5,lampDistance);
        vec2 reflectedSpot=camera.xz+lampRay*(camera.y/virtualHeight);
        vec2 offset=P.xz-reflectedSpot;
        float transverse=dot(offset,vec2(-axis.y,axis.x));
        float along=dot(offset,axis);
        float skew=clamp(lampDistance/virtualHeight,1.,6.);
        float width=.23+.07*skew;
        float extent=width*(1.+1.45*skew);
        float streak=exp(-sq(transverse/width)-sq(along/extent));
        // A lens directly under a lamp has no stable radial axis. Fade the
        // lobe to zero before that degeneracy, then attenuate by distance.
        vec3 reflectedTint=mix(vec3(1.,.49,.11),vec3(.14,.72,1.),step(0.,lamps[i].z));
        float falloff=smoothstep(.5,2.,lampDistance)*(1.-smoothstep(39.,94.,lampDistance));
        col+=reflectedTint*abs(lamps[i].z)*wet*wetLampTexture*falloff*streak*.31;
      }
      if(nearest>0. && nearest<dist+1.) {`);
 // Use the existing sky's two broad cloud layers in the reflection
 // direction. Only tagged upper-floor glass in daylight is coated.
 // The opposite skyline masks the sky, while frames and sills stay matte.
 const paneAnchor='        base+=vec3(.086,.1,.11)*smoothstep(.2,.92,v);';
 swap(paneAnchor,paneAnchor+`
        if(mode.w>.5 && family>.5){
          vec2 paneCloud=bounce.xz/(.12+max(0.,bounce.y));
          vec2 breeze=t*vec2(.03125,-.03125);
          float bank=.66*noise2(paneCloud*1.7+breeze)+.34*noise2(paneCloud*4.8+breeze*2.);
          float cover=smoothstep(.38-.14*wet,.71-.06*wet,bank);
          vec3 air=mix(horizon,top,smoothstep(-.06,.34,bounce.y));
          vec3 cloud=mix(vec3(.92,.94,.96),vec3(.40,.46,.56)+.14*bank,wet);
          vec3 reflectedSky=mix(air,cloud,cover*.9);
          float rim=1.-clamp(dot(n,eye),0.,1.);
          float coat=(.42+.42*rim*rim)*frame*sill*reveal;
          // A soft cool wash below the procedural skyline and bright
          // horizon at its edge suggest shaded facades opposite.
          float haze=smoothstep(skyline-.18,skyline,bounce.y);
          vec3 opposite=mix(vec3(.075,.17,.26),horizon*vec3(.46,.61,.74),haze);
          reflectedSky=mix(opposite,reflectedSky,visibleSky);
          base=mix(base,reflectedSky*vec3(.85,.96,1.),coat);
        }`);
 // Distance to the union of the four Bayglass land rectangles. The two
 // canal mouths stay open to the sea, including the inlet behind HB-4.
 // Only resolved, mirror-enabled water samples the drifting froth field.
 const shoreAnchor='      col=mix(col,mix(vec3(.64,.76,.79),vec3(.24,.34,.46),night),whitecap*chopDetail*(.08+.25*wet));';
 swap(shoreAnchor,shoreAnchor+`
      if(mode.w>.5 && footprint<3.2){
        vec2 west=p-clamp(p,vec2(-32.,-35.),vec2(282.,378.));
        vec2 spur=p-clamp(p,vec2(-32.,378.),vec2(186.,420.));
        vec2 east=p-clamp(p,vec2(354.,-35.),vec2(690.,420.));
        vec2 link=p-clamp(p,vec2(282.,159.),vec2(354.,201.));
        float bankSq=min(min(dot(west,west),dot(spur,spur)),min(dot(east,east),dot(link,link)));
        if(bankSq<144.){
          float shore=sqrt(bankSq);
          float nearBank=1.-smoothstep(1.3,3.2,footprint);
          float wash=(1.-smoothstep(.35,12.,shore))*nearBank;
          // Existing swell moves the leading edge. Noise drifts by whole
          // 128-texel tiles each 4096 s, with fine features filtered first.
          float cells=noise2(p*2.35+t*vec2(.15625,-.25));
          cells=mix(cells,.5,smoothstep(.10,.52,footprint));
          float breakup=.56*patches+.44*cells;
          breakup=mix(breakup,.5,smoothstep(.46,1.74,footprint));
          float front=.48+1.78*crest+.64*wet+1.15*(breakup-.5);
          float soft=.18+.52*footprint;
          float lace=1.-smoothstep(.075,.17+soft,abs(shore-front));
          float churn=1.-smoothstep(.25,max(.35,front+soft),shore);
          float bubbles=smoothstep(.38,.71,breakup+.17*(crest-.5));
          float foam=(.52*lace+.37*churn)*(.16+.84*bubbles)*chopDetail;
          vec3 shoal=mix(vec3(.055,.57,.54),vec3(.028,.195,.245),night);
          col=mix(col,shoal,(.26+.19*crest)*wash*(1.-.32*wet));
          col*=1.-.38*(1.-smoothstep(.05,.74+soft,shore))*nearBank;
          col=mix(col,mix(vec3(.86,.97,.94),vec3(.29,.44,.51),night),foam);
        }
      }`);
 // Aged tarmac with broken bitumen seals and exposed aggregate. Tint the
 // existing road light (including reflected lamps) before car shadows.
 // Repairs and drain covers suppress cracking. One three-channel noise sample.
 const shadeAnchor='      float daylight=(1.-night)*(1.-wet)*(1.-shade);';
 swap(shadeAnchor,`      if(M==3. && mode.w>.5 && footprint<.48){
        float gritFade=1.-smoothstep(.045,.18,footprint);
        float sealFade=1.-smoothstep(.085,.48,footprint);
        float intact=(1.-repair)*(1.-iron);
        vec3 stone=texture2D(noiseTex,(P.xz*3.1+vec2(41.,13.))/128.).rgb-.5;
        float fault=abs(patches-.48+.115*stone.x+.034*grain.y);
        float width=.007+.095*footprint;
        float seal=1.-smoothstep(width*.38,width+.012,fault);
        float fringe=1.-smoothstep(width,.065+width,fault);
        float broken=smoothstep(-.125,.23,stone.y+.15*grain.x);
        float tar=(.31*seal+.068*fringe)*broken*intact*sealFade;
        float fleck=smoothstep(.17,.39,grain.x+.27*stone.z);
        float chip=(.21*fleck+.17*stone.z-.016)*gritFade;
        col*=1.+chip*(1.-.61*wet)*(1.-iron)-tar*(1.+.18*wet);
      }
`+shadeAnchor);
 // Shop glass reflects a simplified opposite street, 14 m across.
 // Project the reflected ray onto that plane. Its floor grid continues
 // across adjacent panes, while mullions and interior lighting stay intact.
 const shopAnchor='    if(P.y>3.05)col*=.36;';
 swap(shopAnchor,shopAnchor+`
    if(mode.w>.5 && night<.5 && detail>0.){
      vec2 opposite=wall-vec2(side,eye.y)*(14./incidence);
      float building=fract(opposite.x/12.);
      float roof=3.9+4.6*fract(floor(opposite.x/12.)*.618);
      float facade=smoothstep(.05,.09,building)*(1.-smoothstep(.89,.93,building));
      facade*=1.-smoothstep(roof-.18,roof+.18,opposite.y);
      vec2 bayEdge=abs(fract(opposite/vec2(2.4,3.2))-.5);
      float windows=1.-smoothstep(.23,.39,max(bayEdge.x,bayEdge.y));
      float curb=1.-smoothstep(.08,.40,abs(opposite.y));
      float street=1.-smoothstep(-.12,.12,opposite.y);
      vec3 elevation=mix(vec3(.36,.47,.53),vec3(.075,.16,.235),windows*detail);
      vec3 mirror=mix(horizon,elevation,facade);
      mirror=mix(mirror,vec3(.115,.16,.21),street)+vec3(.24,.22,.18)*curb;
      float coat=(.28+.33*sq(1.-incidence))*detail*(1.-.27*wet);
      col=mix(col,mirror,coat);
    }`);
 // Downward spill from the six signed street fixtures on opaque walls.
 // Apply before fog in both the street and wet reflection views. The
 // source's finite size softens the near-field peak. No occlusion map.
 const wallAnchor='  if(M==11.)col+=vec3(.21,.12,.045)*mode.z;';
 swap(wallAnchor,wallAnchor+`
  if(mode.w>.5 && night>.5 && abs(n.y)<.3 && P.y<7.53
     && ((M==5. && P.y<5.) || M==7. || M==10.)){
    vec3 spill=vec3(0.);
    for(int j=0;j<6;j++){
      vec3 ray=vec3(lamps[j].x,7.53,lamps[j].y)-P;
      float r2=dot(ray,ray);
      vec3 dir=ray*inversesqrt(max(.01,r2));
      float facing=max(0.,dot(n,dir));
      float down=smoothstep(0.,.46,dir.y);
      float attenuation=74./(36.+r2)*(1.-smoothstep(169.,484.,r2));
      vec3 tint=mix(vec3(1.,.55,.18),vec3(.19,.73,1.),step(0.,lamps[j].z));
      spill+=tint*(abs(lamps[j].z)*facing*down*attenuation);
    }
    float apron=M==5.?1.-smoothstep(3.95,5.,P.y):1.;
    col+=base*(spill/(1.+spill))*(.83-.16*wet)*apron;
  }`);
 // Reflect the broad coastal sky layers on the player's clear lacquer.
 // The curved panel normal, skyline visibility and wind match the scene.
 // Omit the sky's fine vapor layer to soften the reflection on paint.
 // Share the drifting sky with the glazing. The windscreen and side
 // glass use their existing Fresnel factors, edge masks and transmission.
 const coastalSky=`          vec2 cloudUV=ref.xz/(.12+ref.y);
          vec2 wind=t*vec2(.03125,-.03125);
          float bank=.66*noise2(cloudUV*1.7+wind)+.34*noise2(cloudUV*4.8+wind*2.);
          float coverage=smoothstep(.38-.14*wet,.71-.06*wet,bank);
          float glare=max(0.,dot(ref,sun));
          vec3 vapor=mix(vec3(.49,.64,.76),vec3(.95,.95,.91),clamp(.24+.69*bank+.22*glare,0.,1.));
          vapor=mix(vapor,vec3(.40,.46,.56)+vec3(.14)*bank,wet);
          vec3 skyFilm=mix(horizon,top,smoothstep(-.06,.34,ref.y));
          skyFilm=mix(skyFilm,vapor,coverage*(.83+.14*wet));
          float visible=openSky*smoothstep(.0,.11,ref.y)*(1.-smoothstep(.05,.23,footprint));
`;
 const glassAnchor='    if(M==16.){';
 swap(glassAnchor,`    if((M==16. || M==6.) && scoutSurface && mode.w>.5 && night<.5 && openSky>.0 && ref.y>.0){
${coastalSky}          shine+=(skyFilm-envColor)*visible;
    }
    // Broken rain trails cling to the side windows. Project along the
    // body, fade below pixel resolution and leave transparency intact.
    if(M==16. && scoutSurface && mode.w>.5 && wet>.0 && footprint<.048){
      float detailRain=1.-smoothstep(.013,.048,footprint);
      float heightRain=P.y-1.;
      float track=(driver.y-.21*heightRain)*11.;
      float seedRain=hash(vec2(floor(track),sign(driver.x)));
      float strand=fract(track)-.24-.52*seedRain;
      float taper=1.-smoothstep(.015,.09+1.8*footprint,abs(strand));
      float drops=smoothstep(.31,.94,sin(27.*heightRain+43.*seedRain)*.5+.5);
      float sideRain=smoothstep(.40,.58,abs(driver.x));
      float filmRain=wet*detailRain*taper*drops*sideRain;
      shine+=vec3(.34,.45,.53)*filmRain*(.66+.34*edge);
    }
`+glassAnchor);
 const coatAnchor='        col+=coat*.46;';
 swap(coatAnchor,coatAnchor+`
        if(mode.w>.5 && night<.5 && openSky>.0 && ref.y>.0){
${coastalSky}          // Replace a portion of the existing environment contribution.
          // Protect bright pigment while retaining stronger grazing reflections.
          col+=(skyFilm-envColor)*visible*(.24+.39*f);
        }`);
 // Small drops on waxed paint, projected outward down the flanks.
 // Restrict the relief to resolved paint. The lobe and shadow are a
 // tonal approximation, sharing the scene light, not a refraction pass.
 const beadAnchor='      if(abs(driver.x)>.77 && P.y>.26 && P.y<.98 && abs(driver.y)<1.65){';
 swap(beadAnchor,`      if(scoutSurface && mode.w>.5 && wet>.0 && footprint<.034){
        vec2 sheet=driver+clamp(driver*vec2(1.35,.60),-1.,1.)*(1.44-P.y);
        vec2 beadUV=sheet*18.;
        float seed=hash(floor(beadUV)+vec2(9.,41.));
        vec2 q=fract(beadUV)-.5-.39*(vec2(seed,fract(seed*17.3))-.5);
        float radius=.085+.108*fract(seed*5.47);
        float aa=.44*18.*footprint;
        float detail=(1.-smoothstep(.010,.034,footprint))*smoothstep(.14,.34,seed);
        float bead=1.-smoothstep(radius-aa,radius+aa,length(q));
        vec2 glint=q+vec2(.36,-.43)*radius;
        float spot=1.-smoothstep(.01,.67*radius+aa,length(glint));
        vec3 light=mix(vec3(.70,.84,.98),vec3(.22,.47,.72),night);
        col+=(light*spot*.50-col*bead*.26)*detail;
      }
`+beadAnchor);
 return source;
}
