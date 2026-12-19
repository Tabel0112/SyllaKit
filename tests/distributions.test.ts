import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {binomialBars,poissonBars,gamma} from '../src/Distributions'
import {LabContext} from '../src/labState'
import {labs} from '../src/widgets'

function close(actual:number,expected:number){
  assert.ok(Math.abs(actual-expected)<1e-12,`${actual} differs from ${expected}`)
}
function output(name:string,settings:Record<string,number>={}){
  const values=new Map(Object.entries(settings).map(([k,v])=>['test:'+k,v]))
  const html=renderToStaticMarkup(createElement(LabContext.Provider,
    {value:{values,block:'test'}},createElement(labs[name])))
  return html.match(/<output[^>]*>(.*?)<\/output>/)![1].replace(/<[^>]+>/g,'').replaceAll('&lt;','<').replaceAll('&gt;','>')
}

test('binomial threshold includes r on the upper side, even at the support boundaries',()=>{
  assert.deepEqual(binomialBars(5,.5).slice(0,6),[1,5,10,10,5,1].map(x=>x/32))
  assert.match(output('trials'),/P\(X < 3\) ≈ 0.5000/)
  assert.match(output('trials',{p:.8}),/P\(X ≥ 3\) ≈ 0.9421/)
  assert.match(output('trials',{n:1,p:.7,r:2}),/P\(X < 2\) = 1/)
  assert.match(output('trials',{p:0}),/P\(X ≥ 3\) = 0/)
  assert.match(output('trials',{p:1}),/P\(X ≥ 3\) = 1/)
  assert.match(output('trials',{n:10,p:.1,r:10}),/P\(X ≥ 10\) < 0.0001/)
})

test('Poisson last bin includes 10 and beyond, and the wait reverses the count inequality',()=>{
  close(poissonBars(4)[10],.008132242796933864)
  assert.match(output('arrivals'),/P\(N\(4\) < 3\) = P\(T3 > 4\) ≈ 0.6767/)
  assert.match(output('arrivals',{hours:8,r:4}),/P\(N\(8\) ≥ 4\) = P\(T4 ≤ 8\) ≈ 0.5665/)
  assert.match(output('arrivals',{hours:0,r:1}),/P\(T1 > 0\) = 1/)
  assert.match(output('arrivals',{hours:8,r:10}),/P\(T10 ≤ 8\) ≈ 0.0081/)
})

test('doubling Gamma scale stretches the curve and shape one gives an exponential',()=>{
  const base=gamma(3,2),wide=gamma(3,4),exponential=gamma(1,4)
  close(base.density(4),Math.exp(-2))
  close(wide.density(8),base.density(4)/2)
  close(exponential.density(0),.25)
  close(exponential.density(4),Math.exp(-1)/4)
  assert.equal(exponential.density(-1),0)
  assert.equal(output('gammas'),'Mean 6 · SD 3.464 · Mode 4')
  assert.equal(output('gammas',{scale:4}),'Mean 12 · SD 6.928 · Mode 8')
  assert.equal(output('gammas',{shape:1}),'Mean 2 · SD 2 · Mode 0')
})
