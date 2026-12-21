import http from 'k6/http'
import {check,sleep} from 'k6'
export const options={stages:[{duration:'2m',target:200},{duration:'30s',target:0}],thresholds:{checks:['rate>0.98']}}
const base='http://127.0.0.1:5172'
function post(path,b){return http.post(base+path,JSON.stringify(b),{headers:{'Content-Type':'application/json'}})}
export default function(){
 const r=http.get(base+'/products')
 if(__ENV.WRITE && __ITER===0){
  const cart={0:1}
  const token=post('/cart',{cart}).json('token')
  check(post('/checkout',{cart,token}),{'ordered':x=>x.status===200})
 }
 check(r,{'read':x=>x.status===200})
 sleep(0.5)
}
