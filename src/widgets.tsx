import {Trail} from './Trail'
import {Grade} from "./Grade"
import { useState } from 'react'
function Scale(){
  const [n,set]=useState(2000)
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
export const labs:Record<string,()=>React.JSX.Element>={scale:Scale,grade:Grade,trail:Trail}
export function Widget({name}:{name:string}){const View=labs[name];return <View/>}
