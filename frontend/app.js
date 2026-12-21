const photos=['photo0.jpeg', 'photo1.png', 'photo2.jpeg', 'photo3.jpeg', 'photo4.jpeg', 'photo5.webp', 'photo6.jpeg', 'photo7.jpeg', 'listing0.jpeg', 'listing1.png', 'listing2.png', 'listing3.png', 'listing4.jpeg', 'listing5.jpeg', 'listing6.webp', 'listing7.webp', 'listing8.jpeg', 'listing9.png', 'listing10.jpeg', 'listing11.jpeg', 'listing12.jpeg', 'listing13.png', 'listing14.jpeg', 'listing15.jpeg']
const $=id=>document.getElementById(id), modal=document.querySelector('dialog')
const listBox=$('list'), filtersBox=$('filters'), heading=$('title')
const money=n=>'₹'+n.toLocaleString('en-IN')
function show(html){$('detail').innerHTML=html;if(!modal.open)modal.showModal()}
async function api(path,body){
 const response=await fetch('/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
 const data=await response.json()
 if(!response.ok)throw Error(data.error)
 return data
}
window.onunhandledrejection=e=>{show('<h2>Try again</h2><p id="error"></p>');$('error').textContent=e.reason.message}
function historyView(){
 show('<h2>On this browser</h2><div id="records"></div>')
 $('records').innerText=localStorage.records||'Nothing yet'
}
function receipt(result,label){
 const line=label+' · '+money(result.total)+' · #'+result.id.slice(0,10)
 localStorage.records=line+'\n\n'+(localStorage.records||'')
 show('<h2>Confirmed ✓</h2><p id="result"></p>')
 $('result').textContent=line
}
let items=[],category='All',cart={}, saving=false
async function load(){
 items=await api('products')
 if(localStorage.cartToken){
  cart=await api('restore',{token:localStorage.cartToken})
  if(!Object.keys(cart).length) localStorage.removeItem('cartToken')
 }
 filtersBox.replaceChildren()
 for(const c of new Set(['All',...items.map(p=>p[2])])){
  const btn=document.createElement('button')
  btn.textContent=c
  btn.className=category===c?'on':''
  btn.onclick=()=>{category=c;slide=0;for(const el of filtersBox.children)el.className=el===btn?'on':'';render()}
  filtersBox.append(btn)
 }
 render()
}
let slide=0
const pager=document.createElement('div')
pager.id='pager'
heading.after(pager)
function turn(delta){
 slide+=delta
 render()
 heading.scrollIntoView({block:'nearest'})
}
function render(){
 heading.textContent=category==='All'?'Deals of the day':category
 const filtered=items.filter(p=>(category==='All'||category===p[2])&&p[1].toLowerCase().includes($('search').value.toLowerCase()))
 const pages=Math.max(1,Math.ceil(filtered.length/8))
 slide=Math.min(slide,pages-1)
 pager.hidden=pages===1
 pager.innerHTML=`<button aria-label="Previous slide" onclick="turn(-1)" ${slide===0?'disabled':''}>←</button> ${Array.from({length:pages},(_,i)=>`<button aria-label="Slide ${i+1}" class="${i===slide?'on':''}" onclick="turn(${i-slide})">${i+1}</button>`).join(' ')} <button aria-label="Next slide" onclick="turn(1)" ${slide===pages-1?'disabled':''}>→</button>`
 if(category==='All'&&!$('search').value)heading.textContent=['Deals of the day','Tech & gaming','Home, kitchen & sports'][slide]
 listBox.innerHTML=filtered.slice(slide*8,slide*8+8).map(([id,name,c,price,mrp,icon,stock])=>`<article><figure><img src="/${photos[id]}" alt="${name}"></figure><h3>${name}</h3><b>${money(price)}</b> <del>${money(mrp)}</del> <em>${Math.round(100-price*100/mrp)}% off</em><p><button class="action" ${stock?'':'disabled'} onclick="change(${id},1)">${stock?'Add to cart':'Sold out'}</button> ${cart[id]?' × '+cart[id]:''}</p><button class="ask" onclick="guideFor(${id})">Ask about this product</button></article>`).join('')||'No matches'
 $('bag').textContent='Cart · '+Object.values(cart).reduce((a,b)=>a+b,0)
}
$('search').oninput=()=>{slide=0;render()}
async function change(id,n){
 if(saving)return
 saving=true
 const next={...cart}
 next[id]=Math.min(20,(next[id]||0)+n)
 if(!next[id])delete next[id]
 try{
  if(Object.keys(next).length){
   const {token}=await api('cart',{cart:next})
   localStorage.cartToken=token
  }else localStorage.removeItem('cartToken')
  cart=next
  render()
  if(modal.open)showCart()
 }finally{saving=false}
}
function showCart(){
 let sum=0
 const lines=items.map(([id,name,c,price])=>{
 if(!cart[id])return ''
 sum+=price*cart[id]
 return `<p>${name} <button onclick="change(${id},-1)">−</button> ${cart[id]} <button onclick="change(${id},1)">+</button></p>`
 }).join('')
 show('<h2>Your cart</h2>'+(lines||'Your cart is empty')+(sum?'<h3>Total '+money(sum)+'</h3><button class="action" onclick="checkout(this)">Place demo order</button>':''))
}
async function checkout(btn){
 if(saving)return
 btn.disabled=true
 const token=localStorage.cartToken
 saving=true
 let order
 try{order=await api('checkout',{cart,token})}finally{saving=false}
 receipt(order,items.filter(p=>cart[p[0]]).map(p=>p[1]+' × '+cart[p[0]]).join(', '))
 cart={}
 localStorage.removeItem('cartToken')
 load()
}
load()
