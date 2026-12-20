// Original street-cinema materials. Opt-in to the private workshop; the
// stock renderer stays byte-identical. No extra pass or new texture sampler.
export function cinematicFragment(source){
  const swap=(a,b)=>{
    if(source.split(a).length!==2)throw Error('Cinema material anchor drift: '+a.slice(0,55))
    source=source.replace(a,b)
  }
  swap('vec3(.148,.21,.33),night','vec3(.105,.145,.228),night')
  swap('vec3(.022,.033,.114),night','vec3(.018,.022,.069),night')
  swap('vec3(.10,.15,.25)+vec3(.065,.075,.092)*bank','vec3(.065,.081,.158)+vec3(.078,.088,.116)*bank')
  // Podium geometry uses this dedicated, world-locked glass material. Glass,
  // frames, indoor ceiling and accent strips are continuous through corners.
  swap('  if(M==23.){', `  if(M==24.){
    float inc=max(.15,abs(dot(n,eye)));
    float fp=2.*dist/max(1.,env.y*lens.y*inc);
    vec2 bay=vec2(wall.x/4.65, P.y);
    float u=fract(bay.x);
    float id=hash(vec2(floor(bay.x),floor((abs(n.x)>.5?P.x:P.z)*.11)));
    float pillar=smoothstep(.06,.105,u)*(1.-smoothstep(.90,.95,u));
    float aperture=pillar*smoothstep(.28,.39,P.y)*(1.-smoothstep(2.32,2.43,P.y))*(1.-smoothstep(.31,.65,abs(n.y)));
    float parallax=(abs(n.x)>.5?eye.z:eye.x)*.44/inc;
    float inside=fract((wall.x-parallax)/4.65);
    float door=(1.-smoothstep(.14,.155,abs(inside-.5)));
    float shelf=(1.-smoothstep(.025,.075,abs(fract((P.y-eye.y*.44/inc)*2.3)-.72)));
    float mullion=smoothstep(.012,.035,abs(u-.50));
    float floorBand=exp(-sq((P.y-.43)*4.2));
    float soffit=exp(-sq((P.y-2.21)*11.));
    vec3 shopTint=mix(vec3(.27,.68,.79),vec3(.88,.52,.23),step(.54,id));
    vec3 room=vec3(.024,.043,.062)+shopTint*(.12+.38*soffit+.18*floorBand+.13*shelf*(1.-door));
    float glazing=pow(1.-inc,3.);
    room=mix(room,mix(horizon,top,smoothstep(-.1,.65,reflect(-eye,n).y)),.17+.47*glazing);
    vec3 facade=vec3(.073,.098,.128)*( .77+.30*noise2(wall*.72));
    base=mix(facade,room,aperture*mullion);
    float panel=smoothstep(2.44,2.49,P.y)*(1.-smoothstep(2.68,2.73,P.y))*pillar;
    float sign=panel*(.33+.67*smoothstep(.1,.2,abs(fract(wall.x*1.76)-.5)));
    sign=mix(sign,panel*.73,smoothstep(.05,.22,fp));
    base+=C*sign*(.6+.62*night);
    emit=night*(.48*aperture+.53*panel);
  }
  if(M==23.){`)
  // More defined directional storefront signs and metallic accents. Keep
  // clear daytime colors legible and preserve the existing original palette.
  swap('if(M==17.)emit=.38+.52*night;', 'if(M==17.)emit=.42+.80*night;')
  swap('shine=.092+.189*pool;', 'shine=.145+.335*pool;')
  swap('ripple+=(1.-.84*pool)*rough*vec2(.006,.03);','ripple+=(1.-.89*pool)*rough*vec2(.0045,.021);')
  swap('shine*(1.-.64*eye.y)','shine*(1.-.54*eye.y)')
  // Clear-coat specular response on either model (not an orange-only tint).
  swap('      // Clear lacquer over copper pigment.',`      if(scoutSurface){
        float f=pow(1.-clamp(dot(n,eye),0.,1.),4.);
        float sheen=exp(-sq((ref.y-.24)*5.5));
        float first=exp(-sq((P.y-.80-.025*driver.y)*24.))*smoothstep(.60,.85,abs(driver.x));
        vec3 specTint=mix(vec3(.84,.93,1.),vec3(.26,.65,.94),night);
        col+=shine*(.16+.30*f)+specTint*(.075*sheen+.086*first);
        col+=coat*.46;
      }
      // Clear lacquer over copper pigment.`)
  // Grounded custom-car underbody lighting, computed in vehicle-space,
  // no billboard that can float, no effect on motion or collision.
  swap('      col*=carShade(driver,vehicle.zw,axle,footprint,daylight);',`      col*=carShade(driver,vehicle.zw,axle,footprint,daylight);
      float bodyLight=exp(-sq(max(0.,abs(driver.x)-.83)*1.36)-sq(max(0.,abs(driver.y)-1.65)*1.37));
      float edgeLight=exp(-sq((abs(driver.x)-.91)*2.0))*(1.-smoothstep(1.1,2.85,abs(driver.y)));
      float scatter=bodyLight*(.12+.18*wet)+edgeLight*(.12+.13*wet);
      col+=vec3(.018,.43,.94)*scatter*night*(.82+.18*patches);
      // Broader soft brake-lamp spill on wet roads.
      float rearBloom=exp(-sq((driver.y+2.30)*.68)-sq(driver.x*.82));
      col+=vec3(.50,.026,.052)*rearBloom*wet*night*(.19+.34*mode.z);
`)
  swap('float density=.0038+wet*(.0019-.00165*smoothstep(3.,49.,P.y));','float density=.0032+wet*(.0016-.00135*smoothstep(3.,49.,P.y));')
  // A restrained contrast curve protects neon highlights and avoids washing
  // black trim to grey. Only the main scene gets graded; mirrors are linear.
  swap('gl_FragColor=vec4(mix(col,horizon,fog),opacity);',`vec3 finalColor=mix(col,horizon,fog);
  if(mode.x<.5){
    finalColor=max(vec3(0.),finalColor);
    float luminance=dot(finalColor,vec3(.21,.72,.07));
    finalColor=mix(finalColor,finalColor*(.92+.10*smoothstep(.05,.50,luminance)),night);
    finalColor=finalColor/(1.+max(vec3(0.),finalColor-.86)*.72);
  }
  gl_FragColor=vec4(finalColor,opacity);`)
  return source
}
