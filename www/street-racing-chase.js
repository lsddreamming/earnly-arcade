// Metres, world Y up. Only the rendering pose is filtered. The car and
// simulation clock always come from the caller, including during a reset.
const {sin, cos, atan2, exp, min, max, abs, hypot, tan} = Math
const wrap = a => atan2(sin(a),cos(a))
const roadside = b => b.kind==='lamp' || b.kind==='palm'

// Intersect a horizontal camera arm with the expanded map footprints.
// The small near-plane margin also covers storefront trim. No cutout
// through walls, even at zero speed or during a sudden direction change.
export function armLimit(boxes,x,z,dx,dz,length) {
  let limit=length
  for (const b of boxes) {
    const X=b.x-x, Z=b.z-z
    // Posts have no storefront trim. Leave room for the leaning trunk,
    // without treating a post just beside the car as a whole wall.
    // Individual quay feet use the same smooth corner approach. A low
    // bollard cannot reach the eye, but can hide a reversing bumper.
    const post=roadside(b)||b.kind==='crane-foot'||b.kind==='bollard'
    const pad=post ? .6 : 1.03
    const w=b.w/2+pad, d=b.d/2+pad
    if(abs(X)>w+limit || abs(Z)>d+limit) continue
    // Taper the approach to corners. A ray alone can suddenly switch
    // from a full-length arm to a close-up as it grazes a corner.
    // A narrow post can graze the first 2.4 m and miss the rest of
    // the arm. Taper that section too, with less influence near the car.
    const step=post ? .05 : .2
    for(let t=post?0:2.4;t<limit;t+=step){
      const gap=max(0,abs(X-dx*t)-w,abs(Z-dz*t)-d)
      limit=min(limit,t+max(2.4,4.8-t)*gap)
    }
    let near=0,far=limit
    if(abs(dx)<1e-9) { if(abs(X)>w) continue }
    else {
      const a=(X-w)/dx, c=(X+w)/dx
      near=max(near,min(a,c));far=min(far,max(a,c))
    }
    if(abs(dz)<1e-9) { if(abs(Z)>d) continue }
    else {
      const a=(Z-d)/dz, c=(Z+d)/dz
      near=max(near,min(a,c));far=min(far,max(a,c))
    }
    if(near<=far) limit=near
  }
  return limit
}

export function createChase(buildings) {
  const props=buildings.filter(roadside)
  const quay=buildings.filter(b=>b.kind==='crane-foot'||b.kind==='bollard')
  let last
  return function follow({x,z,heading,time=0,speed=0,steer=0,drift=0},aspect) {
    const dt=last?time-last.time:0
    const snap=!last || dt<0 || dt>.25 || hypot(last.x-x,last.z-z)>max(1,dt*55)
      || abs(wrap(heading-last.heading))>.85
    const fast=min(1,abs(speed)/40)
    const desired=6.6+fast*.78+max(0,.93-aspect)*3
    const sway=steer*fast*(.79+.57*min(1,abs(drift)))+.8*(1-fast)
    const target=heading+atan2(sway,desired)
    const yaw=snap?target:wrap(last.yaw+wrap(target-last.yaw)*(1-exp(-13*dt)))
    const dx=-sin(yaw),dz=-cos(yaw)
    const safe=armLimit(buildings,x,z,dx,dz,desired)
    // Contract immediately for safety, ease back once the obstacle clears.
    const arm=snap?safe:min(safe,last.arm+(desired-last.arm)*(1-exp(-4*dt)))
    const compression=1-arm/desired
    const cx=x+dx*arm,cz=z+dz*arm
    const rise=2.68+.29*fast+4.7*compression
    let height=rise
    // Leaves reach 3 m from a crown offset by .42 m, down to 3.7 m.
    // Lamp heads also project past their posts. Keep the view below
    // either canopy, including when a nearby wall shortens the arm.
    if(height>3.58)for(const b of props){
      const X=cx-b.x,Z=cz-b.z
      if(abs(X)>9 || abs(Z)>9)continue
      const gap=max(0,hypot(X,Z)-3.5)
      // At the canopy edge even the ray to the far side of the Scout
      // (2.4 m from centre, roof below 1.52 m) must be below 3.58 m.
      height=min(height,3.58+2*gap/max(2.5,arm+2.4-gap))
    }
    // The inclined legs lean in 3 m over 15.2 m of rise. Stay below
    // their first diagonal braces near a foot, with a continuous release
    // outside the padded footprint. The opening between legs stays clear.
    let fit=0
    if(compression>0)for(const b of quay){
      const gap=max(0,abs(cx-b.x)-b.w/2-.6,abs(cz-b.z)-b.d/2-.6)
      if(b.kind==='crane-foot')height=min(height,5.35+gap)
      fit=max(fit,min(1,4-min(gap,max(0,abs(x-b.x)-b.w/2-.6,abs(z-b.z)-b.d/2-.6)),compression*6))
    }
    let pitch=atan2(height-.86,arm+2.8*(1-compression)**2)
    let zoom=1.96-.25*fast-.44*compression
    if(height<rise||fit){
      // Lowering a compressed camera alone crops the rear bumper. Fit
      // the angular span of the car, blending into the normal chase lens.
      const rear=atan2(height-(arm<2.4?1.52:0),arm-2.4)
      const front=atan2(height-1.52,arm+2.4)
      const lens=min(zoom,.9/tan((rear-front)/2))
      const aim=max(pitch,rear-atan2(.9,lens))
      const depth=(arm-2.4)*cos(aim)+(height-1.52)*sin(aim)
      const width=1.08*abs(cos(yaw-heading))+2.14*abs(sin(yaw-heading))
      const blend=max(fit,min(1,3*(rise-height)))
      pitch+=(aim-pitch)*blend
      zoom+=(min(lens,.9*aspect*depth/width)-zoom)*blend
    }
    last={x,z,heading,time,arm,yaw}
    return {cx,cz,height,pitch,view:yaw,arm,zoom}
  }
}
