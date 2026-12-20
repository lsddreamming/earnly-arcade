// Static meshes only. Preserve the original triangle order for coplanar
// details. Consecutive visible ranges share one draw, including across cells.
export function ranges(data,triangles=Infinity) {
  if(data.length%30!==0 || (triangles!==Infinity && (!Number.isSafeInteger(triangles)||triangles<=0)))throw new RangeError("Invalid static triangle range")
  const out=[]
  for(let start=0; start<data.length; start+=30*triangles) {
    const end=Math.min(data.length,start+30*triangles)
    let x=Infinity,y=Infinity,z=Infinity,X=-Infinity,Y=-Infinity,Z=-Infinity
    for(let i=start;i<end;i+=10){
      x=Math.min(x,data[i]);X=Math.max(X,data[i])
      y=Math.min(y,data[i+1]);Y=Math.max(Y,data[i+1])
      z=Math.min(z,data[i+2]);Z=Math.max(Z,data[i+2])
    }
    out.push({start:start/10,end:end/10,x:(x+X)/2,y:(y+Y)/2,z:(z+Z)/2,
              w:(X-x)/2,h:(Y-y)/2,d:(Z-z)/2})
  }
  return out
}

// Match vertex rotation and +Z projection. Allow 0.1 in unnormalized plane units.
// Reject only when an entire box is beyond one side of the view. Deliberately
// omit far/near rejection. Ground reflections use vertically mirrored bounds.
export function viewTest(cx,height,cz,yaw,pitch,lx,ly,mirror) {
  const s=Math.sin(yaw),c=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch)
  const sign=mirror?-1:1
  const planes=[]
  for(const i of [-1,1]){
    planes.push([s*cp+i*c*lx,-sp,c*cp-i*s*lx])
    const a=cp+i*ly*sp
    planes.push([s*a,-sp+i*ly*cp,c*a])
  }
  return b=>{
    const x=b.x-cx,y=sign*b.y-height,z=b.z-cz
    for(let i=0;i<4;i++){
      const plane=planes[i],a=plane[0],v=plane[1],d=plane[2]
      if(a*x+v*y+d*z+Math.abs(a)*b.w+Math.abs(v)*b.h+Math.abs(d)*b.d<-.1)return false
    }
    return true
  }
}

// A gap may be submitted only between two retained ranges in the same buffer.
// Offscreen ends are always cut. With an unlimited gap the middle needs no
// tests, since the first and last visible groups define the single draw.
export function drawRanges(spans,visible,draw,bridgeTriangles=0){
  if(bridgeTriangles===Infinity){
    let first=0,last=spans.length-1
    while(first<=last && !visible(spans[first]))first++
    if(first>last)return
    while(first<last && !visible(spans[last]))last--
    draw(spans[first].start,spans[last].end-spans[first].start)
    return
  }
  const maxGap=3*bridgeTriangles
  let first=-1,last=0
  for(const span of spans){
    if(!visible(span))continue
    if(first>=0 && span.start-last>maxGap){draw(first,last-first);first=-1}
    if(first<0)first=span.start
    last=span.end
  }
  if(first>=0)draw(first,last-first)
}
