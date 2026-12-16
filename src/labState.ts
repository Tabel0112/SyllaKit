import {createContext, useContext, useState} from 'react'

// Each reader owns a transient map. Nothing here goes into a progress export.
export const LabContext = createContext<{values:Map<string,number>,block:string} | null>(null)

export function useLabNumber(field:string, initial:number) {
  const lab = useContext(LabContext)
  const key = lab?.block + ':' + field
  const [value,set] = useState(()=>lab?.values.get(key) ?? initial)
  return [value,(next:number)=>{
    lab?.values.set(key,next)
    set(next)
  }] as const
}
