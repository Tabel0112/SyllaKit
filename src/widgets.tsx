import {Region,Sampling,Scatter,Density} from './Probability'
import {Trials,Arrivals,Gammas} from './Distributions'
import {Trail} from './Trail'
import {Grade} from "./Grade"
import {useLabNumber} from './labState'
function Scale(){
  const [n,set]=useLabNumber('scale',2000)
  const m=3*n/100
  return <figure style={{margin:'1.5rem 0',padding:'1.25rem',borderRadius:16,background:'#e7f2ed',color:'#164a43'}}>
    <figcaption><b>Keep the paper line at 3 cm</b></figcaption>
    <svg viewBox="0 0 320 85" role="img" aria-label={m+' metres out of 120'}>
      {[0,1,2,3,4].map(i=><g key={i}><path d={'M'+(16+i*72)+' 10v42'} stroke="#a8c8be"/><text x={16+i*72} y="70" fill="currentColor" fontSize="12" textAnchor="middle">{i*30}</text></g>)}
      <rect x="16" y="21" rx="6" height="20" width={288*m/120} fill="#107364"/>
    </svg>
    <label>Map scale · 1:{n}<input style={{display:'block',width:'100%',accentColor:'#107364'}} type="range" min="1000" max="4000" step="500" value={n} onChange={e=>set(+e.target.value)}/></label>
    <output>3 × {n} ÷ 100 = <b>{m} metres</b></output>
  </figure>
}
function Survey(){
  return <figure style={{margin:'1.4em auto',maxWidth:'34rem'}}>
    <svg viewBox="0 0 330 134" role="img" aria-label="Plan view. The tower is 80 metres east and 60 metres north of camp. A diagonal connects them.">
      <path d="M95 108H215V18Z" fill="var(--mint)" stroke="currentColor" strokeDasharray="4 4"/>
      <path d="M95 108L215 18" stroke="var(--accent)" strokeWidth="3"/>
      <path d="M205 108v-10h10" fill="none" stroke="currentColor"/>
      <g fill="currentColor" fontSize="14">
        <text x="46" y="112">Camp</text><text x="224" y="22">Tower</text>
        <text x="155" y="128" textAnchor="middle">80 m east</text><text x="224" y="72">60 m north</text>
        <text transform="translate(150,55) rotate(-36.87)" textAnchor="middle">100 m</text>
      </g>
    </svg>
    <figcaption>Looking down from above. The straight path cuts across the two legs of the walk.</figcaption>
  </figure>
}
export const labs:Record<string,()=>React.JSX.Element>={sampling:Sampling,scatter:Scatter,density:Density,region:Region,survey:Survey,scale:Scale,grade:Grade,trail:Trail,
  trials:Trials,arrivals:Arrivals,gammas:Gammas}
export function Widget({name}:{name:string}){const View=labs[name];return <View/>}
