import {useLabNumber} from './labState'
const panel={margin:'1.5em auto',maxWidth:'35rem',background:'var(--mint)',borderRadius:14,padding:'1em',fontSize:'1rem'}
function Slider({name,value,set,lo=0,hi=10,show}:{name:string,value:number,set:(v:number)=>void,lo?:number,hi?:number,show:string}){
 return <label style={{display:'block',marginTop:'.6em'}}>{name} <b>{show}</b><input style={{display:'block',width:'100%',margin:0,height:34}} aria-valuetext={show} type="range" min={lo} max={hi} value={value} onChange={e=>set(+e.target.value)}/></label>
}
export function Region(){
 const [n,set]=useLabNumber('cut',5),a=n/10
 return <figure style={panel}><figcaption><b>Which pairs survive?</b> The triangle has density 2. The darker part also satisfies X ≤ aY.</figcaption>
 <svg viewBox="0 0 300 217" role="img" aria-label={'Triangle 0 to 1 above y = x. Shaded wedge between the vertical axis and x = '+a+' y.'}>
 <path d="M47 23H213L47 189Z" fill="#b4dacc" stroke="currentColor"/>
 <path d={'M47 23 H'+(47+166*a)+' L47 189Z'} fill="#278274"/>
 <path d={'M47 189 L'+(47+166*a)+' 23'} stroke="#673011" strokeWidth="2.4"/>
 <path d="M47 10V189H236M47 106H130" stroke="currentColor" fill="none" strokeDasharray="4 2"/>
 <path d={'M47 106 h'+83*a} stroke="#fadb93" strokeWidth="4"/>
 <g fontSize="13" fill="currentColor"><text x="27" y="16">y</text><text x="240" y="193">x</text><text x="30" y="28">1</text><text x="14" y="111">½</text><text x="32" y="204">0</text><text x="209" y="205">1</text><text x="148" y="111">y = x</text><text x="217" y="27">y = 1</text><text x={47+166*a} y="17" textAnchor="middle">a</text></g></svg>
 <Slider name="Cutoff a" value={n} set={set} show={a.toFixed(1)}/>
 <output>At y = ½ the highlighted slice runs from 0 to {(a/2).toFixed(2)}. Shaded area = {(a/2).toFixed(2)}. <b>Probability = {a.toFixed(2)}</b>.</output></figure>
}

export function Density(){
 const [n,set]=useLabNumber('x',5),x=n/10
 return <figure style={panel}><figcaption><b>One cutoff, two graphs</b> · The shaded area on the left becomes the height of the dot on the right.</figcaption>
 <svg viewBox="0 0 320 157" role="img" aria-label={'Density 2x rises to 2. Up to '+x+' its area is '+(x*x).toFixed(2)+', the CDF value.'}>
 <g fontSize="13" fill="currentColor"><text x="24" y="18">PDF · 2x</text><text x="190" y="18">CDF · x²</text>
 {[0,1].map(i=><g key={i} transform={'translate('+i*163+',0)'}>
 <path d="M23 26V128H149" stroke="currentColor" fill="none"/><text x="8" y="38">{2-i}</text><text x="15" y="144">0</text><text x="137" y="144">1</text>
 </g>)}
 <path d={'M23 128l'+118*x+' '+(-96*x)+'V128Z'} fill="#80bfa5"/>
 <path d="M23 128L141 32M186 128Q245 128 304 32" fill="none" stroke="var(--accent)" strokeWidth="2.5"/>
 <path d={'M'+(23+118*x)+' 128V'+(128-96*x)+' M'+(186+118*x)+' 128V'+(128-96*x*x)+'H186'} fill="none" stroke="#834921" strokeWidth="2" strokeDasharray="3 2"/>
 <circle cx={186+118*x} cy={128-96*x*x} r="4" fill="#834921"/></g></svg>
 <Slider name="Cutoff x" value={n} set={set} show={x.toFixed(1)}/>
 <output>Density {Number(2*x).toFixed(1)} · <b>P(X ≤ x) = {(x*x).toFixed(2)}</b> · P(X = x) = 0</output></figure>
}
export function Scatter(){
 const [n,set]=useLabNumber('corr',9)
 const r=(n-9)/10
 const points=Array.from({length:21},(_,i)=>{
  const x=(i-10)/10
  const y=r*x/Math.sqrt(11/30)+Math.sqrt(1-r*r)*(x*x-11/30)/Math.sqrt(0.10682222222222222)
  return <circle key={i} cx={156+116*x} cy={110-28*y} r="3.6" fill="var(--accent)"/>
 })
 return <figure style={panel}><figcaption><b>How strong is the straight-line trend?</b> Each dot is one pair. Set the slider to zero and look at the curve.</figcaption>
 <svg viewBox="0 0 312 198" role="img" aria-label={'A curved scatterplot with a linear component. Sample correlation '+r.toFixed(1)}>
 <path d="M26 10V176H294M26 110H294M156 12V176" fill="none" stroke="#829f8d" strokeDasharray="3 3"/>
 <path d={'M40 '+(110+28*r/Math.sqrt(11/30))+'L272 '+(110-28*r/Math.sqrt(11/30))} stroke="#975320" strokeWidth="2"/>
 <g fontSize="14" fill="currentColor"><text x="10" y="18">y</text><text x="294" y="190">x</text><text x="32" y="192">−1</text><text x="152" y="192">0</text><text x="268" y="192">1</text></g>{points}</svg>
 <Slider name="Sample correlation r" value={n} set={set} hi={18} show={r.toFixed(1)}/>
 <output>The fitted line {r===0?'is flat. The height still depends on distance from the centre.':r>0?'rises. A line still misses the bend.':'falls. A line still misses the bend.'}</output></figure>
}
export function Sampling(){
 const [k,set]=useLabNumber('size',1),n=[1,4,16,64][k]
 // Repeated samples from an exponential with rate one, with a reproducible seed.
 let seed=45671
 const bins=Array(48).fill(0) as number[]
 let total=0,squares=0,tail=0
 for(let j=0;j<3000;j++){
  let sum=0
  for(let i=0;i<n;i++){seed=seed*16807%2147483647;sum-=Math.log(seed/2147483647)}
  const avg=sum/n,b=Math.floor(avg*12)
  if(b<48)bins[b]++
  else tail++
  total+=avg;squares+=avg**2
 }
 const mean=total/3000,sd=Math.sqrt((squares-3000*mean*mean)/2999)
 return <figure style={panel}><figcaption><b>3,000 samples from the same population</b> · Each observation is an exponential waiting time with mean 1 minute. Each bar counts sample means in a fixed interval.</figcaption>
 <svg viewBox="0 0 310 170" role="img" aria-label={'Histogram of 3000 sample means, sample size '+n+', observed SD '+sd.toFixed(3)}>
 <g fontSize="12" fill="currentColor">{[0,400,800].map(v=><g key={v}><text x="27" textAnchor="end" y={132-v*.134}>{v}</text><path d={'M30 '+(128-v*.134)+'h264'} stroke="#96b6a9" fill="none"/></g>)}
 {bins.map((b,i)=><rect key={i} x={30+i*5.5} y={128-b*.134} width="5" height={b*.134} fill="#167263"/>)}
 <path d="M96 10V128" stroke="#a9611d" strokeDasharray="4 2" strokeWidth="2"/>
 {[0,1,2,3,4].map(v=><text key={v} x={30+v*66} y="144" textAnchor="middle">{v}</text>)}<text x="160" y="163" textAnchor="middle">Mean wait (minutes)</text></g></svg>
 <Slider name="Observations per sample · n =" value={k} set={set} hi={3} show={String(n)}/>
 <output>Mean {mean.toFixed(3)} · simulated SD {sd.toFixed(3)} · <b>theory {(1/Math.sqrt(n)).toFixed(3)}</b> min. {tail} means ≥ 4 fall beyond the axis.</output></figure>
}
