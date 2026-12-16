import {useLabNumber} from './labState'
export function gradeValue(rise:number,run:number){
  if(run<=0||!Number.isFinite(run)||!Number.isFinite(rise))throw Error('Use a positive run and finite lengths')
  return 100*rise/run
}
export function Grade(){
  const [rise,up]=useLabNumber('rise',20)
  const [run,across]=useLabNumber('run',200)
  const x=15+run*.7, y=90-rise*.7, value=gradeValue(rise,run)
  return <figure style={{margin:'1.4rem 0',background:'var(--mint)',padding:'1.2rem',borderRadius:'14px'}}>
    <figcaption><b>Compare climbs on the same scale</b></figcaption>
    <svg viewBox="0 0 310 120" role="img" aria-label={`Run ${run} m, rise ${rise} m, grade ${value}%`}>
      {[0,1,2,3,4].map(t=><g key={t}><path d={`M${15+t*70} 15V90`} stroke="#aac6be"/>
        <text x={15+t*70} y="108" textAnchor="middle" fill="currentColor" fontSize="11">{100*t}</text></g>)}
      <path d="M15 90H295" stroke="#65847a"/>
      <path d={`M15 90 L${x} ${y}V90Z`} fill="#bdddd2"/>
      <path d={`M15 90 L${x} ${y}`} stroke="#006854" strokeWidth="3"/>
      <path d={`M${x} ${y}V90`} stroke="#9b4b17" strokeWidth="2" strokeDasharray="4 2"/>
      <text x={Math.max(80,x)} y={y-7} fontSize="12" fill="currentColor" textAnchor="end">{rise} m up</text>
    </svg>
    <label>Horizontal run · {run} m<input style={{display:'block',width:'100%'}} type="range" min="50" max="400" step="50" value={run} onChange={e=>across(+e.target.value)}/></label>
    <label>Rise · {rise} m<input style={{display:'block',width:'100%'}} type="range" min="0" max="100" step="5" value={rise} onChange={e=>up(+e.target.value)}/></label>
    <output>100 × {rise} ÷ {run} {value===+value.toFixed(2)?'=':'≈'} <b>{+value.toFixed(2)}%</b></output>
  </figure>
}
