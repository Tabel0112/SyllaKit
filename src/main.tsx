import {createRoot} from 'react-dom/client'
import Reader from './Reader'
import type {Course} from './model'
const course:Course=JSON.parse(document.getElementById('course')!.textContent!)
createRoot(document.getElementById('root')!).render(<Reader course={course}/>)
