import {useLabNumber} from './labState'
import {gradeValue} from './Grade'

// Compare one section at a time against a steady 10% climb.
const climbs = [
  {start:0, end:200, from:90, to:110, label:'Entire trail'},
  {start:0, end:100, from:90, to:95, label:'First half'},
  {start:100, end:200, from:95, to:110, label:'Last half'}
]

export function Trail(){
  const [frame,choose]=useLabNumber('section',0)
  const {start,end,from,to,label}=climbs[frame]
  const rise=to-from, run=end-start
  const x=(m:number)=>28+m*1.25
  const y=(m:number)=>124-(m-90)*5
  return <figure style={{margin:'1.5rem 0',padding:'1rem',background:'var(--mint)',borderRadius:14}}>
    <figcaption><b>Where does the trail get steep?</b></figcaption>
    <svg viewBox="0 -4 306 157" role="img" aria-label="A steady trail climbs from 90 to 110 metres. The other reaches only 95 metres halfway up. Elevation is exaggerated four times.">
      <path d="M28 24V124H278 M153 99V124 M278 24V124" stroke="currentColor" opacity=".3" fill="none"/>
      <path d="M28 124L278 24" stroke="#516369" strokeWidth="2" strokeDasharray="4 4" fill="none"/>
      <path d="M28 124 L153 99 L278 24" stroke="#407568" strokeWidth="2" fill="none"/>
      <path d={frame===0?'M28 124 L153 99 L278 24':`M${x(start)} ${y(from)} L${x(end)} ${y(to)}`}
        stroke="#036052" strokeWidth="5" strokeLinejoin="round" fill="none"/>
      {[[0,90],[100,95],[200,110]].map(([dist,elev])=><g key={dist}>
        <circle cx={x(dist)} cy={y(elev)} r="4" fill="#904019" stroke="white"/>
        <text x={x(dist)} y={dist===100?117:y(elev)-10} stroke="var(--mint)" strokeWidth="3" paintOrder="stroke" fontSize="15" fill="currentColor" textAnchor="middle">{elev} m</text>
        <text x={x(dist)} y="143" fontSize="14" fill="currentColor" textAnchor="middle">{dist} m</text>
      </g>)}
    </svg>
    <small>Dashed line · steady 10% climb. Horizontal distance along the bottom. Heights exaggerated 4×.</small>
    <div role="group" aria-label="Inspect the solid trail" style={{display:'flex',gap:6,flexWrap:'wrap',margin:'.8rem 0'}}>
      {climbs.map((item,i)=><button key={i} aria-pressed={frame===i} className={frame===i?'':'light'}
        style={{margin:0,padding:'.55rem .65rem'}} onClick={()=>choose(i)}>{item.label}</button>)}
    </div>
    <div aria-live="polite" aria-atomic="true">
      {label} · {to} − {from} = {rise} m up over {run} m across.
      <output>100 × {rise} ÷ {run} = <b>{gradeValue(rise,run)}%</b></output>
    </div>
  </figure>
}
