export interface Attempt { draft?:string; answer?:string; score?:number; retry?:boolean }
export interface Session {
  lesson:string; top:number; notes:Record<string,string>; done:string[]
  revisit?:string[]; textSize?:number
  practice:Record<string,Attempt>; redo?:Record<string,Attempt>
  exam:{deadline:number; finished:boolean; answers:Record<string,Attempt>}
}

import type { Course } from './model'
import { z } from 'zod'
const attempt=z.strictObject({
  draft:z.string().optional(),answer:z.string().optional(),
  score:z.number().nonnegative().multipleOf(0.5).optional(),retry:z.boolean().optional()
})
const attempts=z.record(z.string(),attempt)
const record=z.strictObject({
  format:z.literal(1),course:z.string(),revision:z.int().positive(),
  data:z.strictObject({
    lesson:z.string(),top:z.number().nonnegative(),notes:z.record(z.string(),z.string()),
    revisit:z.array(z.string()).optional(),textSize:z.int().min(0).max(2).optional(),
    done:z.array(z.string()),practice:attempts,redo:attempts.optional(),
    exam:z.strictObject({deadline:z.number().nonnegative(),finished:z.boolean(),answers:attempts})
  })
})

export function fresh(c:Course):Session{
  return {lesson:c.lessons[0].id,top:0,notes:{},done:[],practice:{},exam:{deadline:0,finished:false,answers:{}}}
}
export function serialize(c:Course,state:Session){
  return JSON.stringify({format:1,course:c.id,revision:c.revision,data:state})
}
export function restore(c:Course,s:string):Session{
  const {course,revision,data}=record.parse(JSON.parse(s))
  if(c.id!==course||revision>c.revision) throw Error('Different course or newer revision')
  const ids=new Set(c.lessons.map(l=>l.id))
  const qs=new Map(c.lessons.flatMap(l=>l.questions).map(q=>[q.id,q]))
  if(!ids.has(data.lesson)){data.lesson=c.lessons[0].id;data.top=0}
  data.done=[...new Set(data.done.filter(k=>ids.has(k)))]
  if(data.revisit){
    const valid=new Set([...ids].map(id=>'lesson:'+id))
    for(const q of qs.values()) if(q.kind!=='exam') valid.add('task:'+q.id)
    data.revisit=[...new Set(data.revisit.filter(k=>valid.has(k)))]
  }
  data.notes=Object.fromEntries(Object.entries(data.notes).filter(([k])=>ids.has(k)))
  for(const pool of [data.practice,data.exam.answers,data.redo??{}]){
    for(const [k,a] of Object.entries(pool)){
      const q=qs.get(k)
      if(!q||(q.kind==='exam')!==(pool!==data.practice)){delete pool[k];continue}
      if(a.score!==undefined&&(a.score>q.marks || (q.answer===undefined && !Number.isInteger(a.score)))) delete a.score
    }
  }
  if(c.revision!==revision){data.top=0;data.exam=fresh(c).exam}
  return data
}
const key=(c:Course)=>'syllakit:1:'+c.id
export function load(c:Course){
  try{
    const text=localStorage.getItem(key(c))
    const state=text?restore(c,text):fresh(c)
    return {state,persistent:true}
  } catch{return {state:fresh(c),persistent:false}}
}
export function save(c:Course,state:Session){
  try{localStorage.setItem(key(c),serialize(c,state));return true}
  catch{return false}
}
