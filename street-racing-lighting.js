// 1 m texels on the same world projection as the shadow mask. Two independent
// channels preserve amber and blue contributions when lights overlap.
export const lightWidth=768, lightHeight=512
export function pavementAtlas(lights,customStreet=false){
  const map=new Uint8Array(2*lightWidth*lightHeight)
  for(const [x,z,kind] of lights){
    const u=x+49.5,v=z+49.5
    // Cool fixtures spread more light sideways than the old amber heads.
    // Bake a broad batwing distribution into the same two-channel atlas.
    // cos^3 combines inverse-square distance and ground incidence, with a
    // sin^2 off-axis boost and smooth cutoff from 7 to 16 m. The lens is
    // 7.53 m high. No per-frame math, extra texture or dynamic shadowing.
    const wide=customStreet&&kind===1,reach=wide?16:13
    for(let j=Math.max(0,Math.ceil(v-reach));j<=Math.min(lightHeight-1,v+reach);j++)
      for(let i=Math.max(0,Math.ceil(u-reach));i<=Math.min(lightWidth-1,u+reach);i++){
        if(wide){
          const d2=(i-u)**2+(j-v)**2
          if(d2>=256)continue
          const cos2=7.53**2/(7.53**2+d2)
          const fade=Math.min(1,(16-Math.sqrt(d2))/9)
          const gain=cos2*Math.sqrt(cos2)*(1+2.45*(1-cos2))*fade*fade*(3-2*fade)
          const k=2*(j*lightWidth+i)+kind
          map[k]=Math.min(255,map[k]+Math.round(100*gain))
          continue
        }
        const intensity=1-((i-u)**2+(j-v)**2)/151
        if(intensity<=0)continue
        const k=2*(j*lightWidth+i)+kind
        map[k]=Math.min(255,map[k]+Math.round(100*intensity**2))
      }
  }
  return map
}

// The six closest fixtures can add small halos. Ease each halo to zero
// before its slot changes hands. Sign encodes tint, magnitude encodes gain.
export function haloUniforms(lights,x,z,out,distances=new Float64Array(lights.length)) {
  // Stable insertion keeps the previous pose's order on exact ties, even
  // outside the first seven. Most lights move few places between poses.
  for(let i=0;i<lights.length;i++){
    const lamp=lights[i],d=(lamp[0]-x)**2+(lamp[1]-z)**2
    let j=i
    while(j>0&&distances[j-1]>d){
      distances[j]=distances[j-1]
      lights[j]=lights[j-1]
      j--
    }
    distances[j]=d
    lights[j]=lamp
  }
  const edge=lights.length>6?Math.sqrt(distances[6]):Infinity
  out.fill(0)
  for(let i=0;i<Math.min(lights.length,6);i++){
    const lamp=lights[i],t=Math.min(1,(edge-Math.sqrt(distances[i]))/9)
    out[3*i]=lamp[0];out[3*i+1]=lamp[1]
    out[3*i+2]=(lamp[2]?1:-1)*t*t*(3-2*t)
  }
  return out
}
