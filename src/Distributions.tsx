import {useLabNumber} from './labState'

const panel={margin:'1.5em auto',maxWidth:'35rem',background:'var(--mint)',borderRadius:14,padding:'1em',fontSize:'1rem'}
function Slider({name,value,set,min,max,step=1}:{
  name:string,value:number,set:(v:number)=>void,min:number,max:number,step?:number
}){
  return <label style={{display:'block',marginTop:'.6em'}}>{name} <b>{value}</b>
    <input type="range" aria-label={name} min={min} max={max} step={step} value={value}
      style={{display:'block',width:'100%'}} onChange={e=>set(+e.target.value)}/>
  </label>
}

const limit=10
export function binomialBars(n:number,p:number){
  // On each trial a success moves the count up one. Work backwards to keep the old masses.
  const bars=Array<number>(limit+1).fill(0)
  bars[0]=1
  for(let trial=1;trial<=n;trial++){
    for(let k=trial;k>0;k--)bars[k]=(1-p)*bars[k]+p*bars[k-1]
    bars[0]*=1-p
  }
  return bars
}

function sum(values:number[]){return values.reduce((a,b)=>a+b,0)}
export function poissonBars(mean:number){
  const bars=[Math.exp(-mean)]
  for(let k=1;k<limit;k++)bars.push(bars[k-1]*mean/k)
  // The last bar contains every count at or above the largest selectable threshold.
  bars.push(Math.max(0,1-sum(bars)))
  return bars
}

function probability(p:number){
  if(p===0)return '= 0'
  if(p===1)return '= 1'
  const rounded=p.toFixed(4)
  if(rounded==='0.0000')return '< 0.0001'
  if(rounded==='1.0000')return '> 0.9999'
  return '≈ '+rounded
}

function Counts({bars,hours,children}:{bars:number[],hours?:number,children:React.ReactNode}){
  const [r,setR]=useLabNumber('r',3)
  const arrivals=hours!==undefined
  const variable=arrivals?'N('+hours+')':'X'
  const above=sum(bars.slice(r)),below=1-above
  const top=Math.max(...bars)>.5?1:.5
  return <figure style={panel}>
    <figcaption><b>{arrivals?'Poisson arrivals':'Binomial successes'}</b> · Each bar shows a probability.
      Counts below {r} lie left of the dashed line.{arrivals?' The last bar includes all counts of 10 or more.':''}</figcaption>
    <svg viewBox="0 0 320 145" role="img" fontSize="13" fill="currentColor"
      aria-label={`Probability of fewer than ${r} ${arrivals?'arrivals':'successes'} ${probability(below)}`}>
      {[0,top/2,top].map(t=><g key={t}>
        <text x="32" y={118-100*t/top} textAnchor="end">{t}</text>
        <path d={`M36 ${114-100*t/top}h275`} stroke="currentColor" opacity=".25"/>
      </g>)}
      {bars.map((p,k)=><g key={k}>
        <title>{`${k}${arrivals&&k===limit?'+':''} · probability ${probability(p)}`}</title>
        <rect x={39+25*k} y={114-100*p/top} width="19" height={100*p/top} fill={k<r?'var(--accent)':'#984519'}/>
        <text x={48.5+25*k} y="133" textAnchor="middle">{k}{arrivals&&k===limit?'+':''}</text>
      </g>)}
      <path d={`M${36+25*r} 6V116`} stroke="currentColor" strokeDasharray="4 3" strokeWidth="2"/>
    </svg>
    {children}
    <Slider name="Threshold r" value={r} set={setR} min={1} max={limit}/>
    <output style={{fontSize:arrivals?'1.08rem':undefined,textWrap:'wrap'}}>
      <span style={{whiteSpace:'nowrap'}}>P({variable} &lt; {r})</span>{' '}
      {arrivals&&<><span style={{whiteSpace:'nowrap'}}>= P(T<sub>{r}</sub> &gt; {hours})</span>{' '}</>}
      <b>{probability(below)}</b><br/>
      <span style={{whiteSpace:'nowrap'}}>P({variable} ≥ {r})</span>{' '}
      {arrivals&&<><span style={{whiteSpace:'nowrap'}}>= P(T<sub>{r}</sub> ≤ {hours})</span>{' '}</>}
      <b>{probability(above)}</b>
    </output>
    {arrivals&&<small>N(t) counts arrivals by hour t. T<sub>{r}</sub> is the time of arrival number {r}.</small>}
  </figure>
}

export function Trials(){
  const [n,setN]=useLabNumber('n',5), [p,setP]=useLabNumber('p',.5)
  return <Counts bars={binomialBars(n,p)}>
    <Slider name="Independent trials n" value={n} set={setN} min={1} max={limit}/>
    <Slider name="Success probability p" value={p} set={setP} min={0} max={1} step={.1}/>
    X counts successes in {n} {n===1?'trial':'trials'}.
  </Counts>
}

export function Arrivals(){
  const [hours,setHours]=useLabNumber('hours',4)
  return <Counts bars={poissonBars(.5*hours)} hours={hours}>
    <Slider name="Hours t" value={hours} set={setHours} min={0} max={8}/>
    Mean count = 0.5 per hour × {hours} h = <b>{.5*hours}</b>
  </Counts>
}

export function gamma(shape:number,scale:number){
  // Integer shape. At shape one the density starts at 1/scale.
  function density(x:number){
    if(x<0)return 0
    let value=Math.exp(-x/scale)/scale
    for(let i=1;i<shape;i++)value*=x/(scale*i)
    return value
  }
  return {density,mean:shape*scale,sd:Math.sqrt(shape)*scale,mode:(shape-1)*scale}
}

export function Gammas(){
  const [shape,setShape]=useLabNumber('shape',3), [scale,setScale]=useLabNumber('scale',2)
  const {density,mean,sd,mode}=gamma(shape,scale)
  const points=Array.from({length:257},(_,i)=>`${36+i},${140-240*density(i/8)}`)
  return <figure style={panel}>
    <figcaption><b>Gamma density</b> · Both axes stay fixed. The dashed line marks the mean.</figcaption>
    <svg viewBox="0 0 320 169" role="img" fontSize="13" fill="currentColor"
      aria-label={`Gamma density peaks at ${mode}. Mean ${mean}. The curve continues beyond 32.`}>
      {[0,.25,.5].map(y=><g key={y}>
        <text x="31" y={144-240*y} textAnchor="end">{y}</text>
        <path d={`M36 ${140-240*y}H292`} stroke="currentColor" opacity=".25"/>
      </g>)}
      {[0,8,16,24,32].map(x=><text key={x} x={36+8*x} y="158" textAnchor="middle">{x}</text>)}
      <text x="309" y="144">x</text>
      <polyline points={points.join(' ')} stroke="var(--accent)" strokeWidth="2.5" fill="none"/>
      <path d={`M${36+8*mean} 14V140`} stroke="#984519" strokeDasharray="4 3" strokeWidth="2"/>
    </svg>
    <Slider name="Shape" value={shape} set={setShape} min={1} max={5}/>
    <Slider name="Scale" value={scale} set={setScale} min={2} max={4}/>
    <output>Mean {mean} · SD {+sd.toFixed(3)} · Mode {mode}</output>
    <small>{shape===1?'Shape 1 gives an exponential density with its peak at zero.':'The mode is the x value at the peak.'} The right tail continues past 32.</small>
  </figure>
}
