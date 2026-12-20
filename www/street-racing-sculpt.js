// Local body coordinates in metres. Keep wheel hubs, arches and rocker fixed.
const ramp=(a,b,x)=>{const u=Math.min(1,Math.max(0,(x-a)/(b-a)));return u*u*(3-2*u)}
export function profile(x,y,z){
 const roof=ramp(.96,1.49,y), nose=ramp(1.02,2.08,z)
 const tail=ramp(.5,1.8,-z), upper=ramp(.75,1.38,y)
 const corner=ramp(.36,.93,Math.abs(x))
 return [x*(1-.057*roof-.037*nose),
   y-roof*(.056+.098*tail+.04*corner)-nose*ramp(.29,.87,y)*(.084+.028*corner),
   z+tail*upper*.269-nose*(.102*corner+.047*ramp(.18,.67,y))-.073*roof*ramp(-.37,.46,z)]
}
// The nose has six corner facets either side of a single broad centre quad.
// Reuse its actual ring edges so the lenses, arch returns and cowl stay put.
function roundNose(data,bridges){
 if(bridges.length!==5)return
 const mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t)
 const point=i=>data.slice(i,i+3)
 const bands=bridges.map(i=>i-6*60)
 const ring=(j,height,bow)=>{
  const start=bands[Math.min(4,j)],offset=j===5?10:0
  const p=Array.from({length:13},(_,k)=>point(start+60*k+offset))
  p.push(point(start+12*60+(j===5?20:50)))
  const mid=[]
  for(let k=1;k<8;k++){
   const t=k/8,weight=4*t*(1-t),v=mix(p[6],p[7],t)
   v[1]+=height*weight
   v[2]+=bow*weight
   mid.push(v)
  }
  p.splice(7,0,...mid)
  return p
 }
 // Keep the bumper's crown behind the recessed intake and round the
 // lower return. At the windshield the new points lie on the glass edge.
 const sill=ring(0,0,.052),lip=ring(1,0,.054),belt=ring(2,.003,.027)
 const brow=ring(3,.014,.062),hood=ring(4,.029,.043),cowl=ring(5,0,0)
 const between=(a,b,t,lift,reach)=>a.map((p,k)=>{
  const v=mix(p,b[k],t),fade=ramp(0,6,Math.min(k,a.length-1-k))
  v[1]+=lift*fade
  v[2]+=reach*fade
  return v
 })
 const rows=[sill,between(sill,lip,.5,-.008,.016),lip,between(lip,belt,.5,0,.005),belt,brow,hood]
 // A tight leading radius rolls into a shallow crown, easing to the cowl.
 for(const t of [.04,.14,.37,.68]){
  const lift=t*(1-t)*(.135+.59*(1-t)**6)
  rows.push(between(hood,cowl,t,lift,0))
 }
 rows.push(cowl)
 // Average *unit* tangents so short fillets and long panels meet smoothly.
 const unit=v=>{const length=Math.hypot(...v)||1;return v.map(x=>x/length)}
 const tangent=(a,b,c)=>mix(unit(b.map((v,k)=>v-a[k])),unit(c.map((v,k)=>v-b[k])),.5)
 const vertices=rows.map((row,j)=>row.map((p,k)=>{
  const [x,y,z]=tangent(rows[j-1]?.[k]||p,p,rows[j+1]?.[k]||p)
  const [u,v,w]=tangent(row[k-1]||p,p,row[k+1]||p)
  return [...p,...unit([y*w-z*v,z*u-x*w,x*v-y*u])]
 }))
 // Replace bands back to front so the original offsets remain valid.
 const stops=[0,2,4,5,6,vertices.length-1]
 for(let i=4;i>=0;i--){
  const start=bands[i],finish=data.slice(start+6,start+10),out=[]
  for(let j=stops[i];j<stops[i+1];j++){
   const a=vertices[j],b=vertices[j+1]
   for(let k=1;k<a.length;k++)
    for(const p of [a[k-1],b[k-1],b[k],a[k-1],b[k],a[k]])out.push(...p,...finish)
  }
  data.splice(start,13*60,...out)
 }
}
export function sculpt(data){
 const bridges=[]
 for(let i=0;i<data.length;i+=10){
  if(data[i+9]===12)continue
  const [x,y,z,a,b,c]=data.slice(i,i+6),h=.0001
  // mesh.face emits each ring quad as A B C, A C D. Find the five
  // centre spans before deforming either end of the original broad edge.
  if(data[i+9]===2&&x>.55&&z>1.85&&y<.9&&data[i+50]===-x&&data[i+52]===z&&data[i+11]>y)
   bridges.push(i)
  const p=profile(x,y,z)
  const tangent=q=>q.map((v,j)=>(v-p[j])/h)
  const X=tangent(profile(x+h,y,z)),Y=tangent(profile(x,y+h,z)),Z=tangent(profile(x,y,z+h))
  // Inverse transpose using the three cofactor columns, normalized.
  const n=[0,1,2].map(j=>{
   const u=(j+1)%3,v=(j+2)%3
   return a*(Y[u]*Z[v]-Y[v]*Z[u])+b*(Z[u]*X[v]-Z[v]*X[u])+c*(X[u]*Y[v]-X[v]*Y[u])
  })
  const len=Math.hypot(...n)||1
  for(let j=0;j<3;j++){data[i+j]=p[j];data[i+3+j]=n[j]/len}
 }
 roundNose(data,bridges)
}
