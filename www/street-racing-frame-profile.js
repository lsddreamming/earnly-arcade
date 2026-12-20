// Private-only runtime diagnostics. No storage, transmission, account or reward
// state. Clock samples are RAF cadence and JS wall time, not GPU timer queries.
const METRICS=['gapMs','simulationMs','renderSubmitMs','hudMs','cpuMs']
function summarise(values) {
  if (!values.length) return null
  values=values.slice().sort((a,b)=>a-b)
  const mean=values.reduce((a,b)=>a+b,0)/values.length
  const rank=p=>values[Math.max(0,Math.ceil(p*values.length)-1)]
  return {count:values.length,mean,p50:rank(.5),p95:rank(.95),p99:rank(.99),max:values.at(-1)}
}
export function createFrameProfile({capacity=3600}={}) {
  if (!Number.isSafeInteger(capacity)||capacity<1||capacity>36000) throw Error('Invalid private profile capacity')
  const ring=new Array(capacity)
  let count=0,index=0,previous=null,accepted=0,rejected=0
  function discontinuity() { previous=null }
  function record({at,quality,time,weather,width,height,city='unspecified',district='unspecified',car='unspecified',mode='unspecified',sound=false,simulationMs,renderSubmitMs,hudMs,cpuMs}) {
    // Key includes actual drawing-buffer dimensions; avoid blending viewports,
    // presets or weather. No user-specific identifiers or input data collected.
    // City, car, play mode and audio workload can have very different costs.
    // District is separately grouped while continuous crossings retain their
    // incoming RAF gap (including streaming stalls) at the destination.
    const metrics={simulationMs,renderSubmitMs,hudMs,cpuMs}
    if (!Number.isFinite(at)||at<0||!Number.isSafeInteger(width)||width<1||!Number.isSafeInteger(height)||height<1||
        [quality,time,weather,city,district,car,mode].some(v=>typeof v!=='string'||v.length>64)||
        typeof sound!=='boolean'||Object.values(metrics).some(v=>!Number.isFinite(v)||v<0)||
        (previous && at<=previous.at)) {
      rejected++;discontinuity();return false
    }
    const continuity=JSON.stringify([quality,time,weather,width,height,city,car,mode,sound])
    const key=JSON.stringify([quality,time,weather,width,height,city,district,car,mode,sound])
    const crossing=previous?.continuity===continuity&&previous.district!==district
    if(previous?.continuity===continuity) metrics.gapMs=at-previous.at
    // First frame after pause/resume or a quality switch intentionally has no
    // interval. A long active-frame interval remains included as stutter.
    previous={at,continuity,district}
    ring[index]={key,metrics,crossing}
    index=(index+1)%capacity;count=Math.min(count+1,capacity);accepted++
    return true
  }
  function snapshot() {
    const groups=new Map()
    for(let i=0;i<count;i++){
      const {key,metrics,crossing}=ring[(index-count+i+capacity)%capacity]
      if(!groups.has(key))groups.set(key,{metrics:Object.fromEntries(METRICS.map(m=>[m,[]])),crossingGaps:[]})
      const group=groups.get(key)
      for(const metric of METRICS)if(Number.isFinite(metrics[metric]))group.metrics[metric].push(metrics[metric])
      if(crossing&&Number.isFinite(metrics.gapMs))group.crossingGaps.push(metrics.gapMs)
    }
    return {kind:'local-browser-raf-and-js-wall-clock',capacity,retainedSamples:count,totalSamples:accepted,rejectedSamples:rejected,
      groups:[...groups].map(([key,{metrics,crossingGaps}])=>{
        const [requestedQuality,time,weather,width,height,city,district,car,mode,sound]=JSON.parse(key)
        const summary=Object.fromEntries(METRICS.map(m=>[m,summarise(metrics[m])]))
        const gaps=metrics.gapMs
        return {requestedQuality,time,weather,width,height,city,district,car,mode,sound,...summary,
          incomingDistrictCrossings:summarise(crossingGaps),
          approximateCadenceFps:summary.gapMs?1000/summary.gapMs.mean:null,
          intervalsOver33ms:gaps.filter(n=>n>1000/30).length,intervalsOver100ms:gaps.filter(n=>n>100).length}
      })}
  }
  function reset() { ring.fill(undefined);count=index=accepted=rejected=0;discontinuity() }
  return {record,discontinuity,snapshot,reset}
}
