const busGuide = typeof buses !== 'undefined'
const titleText = busGuide ? 'Trip guide' : 'Shopping guide'
document.body.insertAdjacentHTML('beforeend',`
<button id="openGuide">✦ ${titleText}</button>
<aside id="guide" hidden aria-label="${titleText}">
<header><button aria-label="Close guide" id="closeGuide">×</button>✦ ${titleText}<br><span id="mode">Local guide</span></header>
<div id="messages" aria-live="polite"></div><div id="suggest"></div>
<form><input aria-label="Your question" maxlength="300" required placeholder="Ask a question…"><button class="action">Send</button></form></aside>`)
const panel=$('guide'), form=panel.querySelector('form'), field=form.querySelector('input')
let selected=null, previous='', currentRoute='', requestNo=0
function message(value,mine=false){
 const line=document.createElement('p')
 line.textContent=value
 if(mine)line.className='mine'
 $('messages').append(line)
 $('messages').scrollTop=$('messages').scrollHeight
 return line
}
function guideFor(index=null){
 requestNo++
 selected=index
 previous=''
 currentRoute=busGuide?route:''
 panel.hidden=false
 $('openGuide').hidden=true
 $('messages').replaceChildren()
 $('suggest').replaceChildren()
 const hints=busGuide?['Cheapest bus','Compare departures','How do seat holds work?']:['Under ₹3,000','Compare audio','Biggest discount']
 message(busGuide?'Compare fares and seats for '+route.split('|').join(' · ')+'.':'I can compare products, prices and stock. Try “headphones under ₹4,000”.')
 for(const hint of hints){
  const chip=document.createElement('button')
  chip.textContent=hint
  chip.onclick=()=>ask(hint)
  $('suggest').append(chip)
 }
 if(index!==null)ask('Tell me about '+(busGuide?buses[index]:items[index][1]))
 field.focus()
}
$('closeGuide').onclick=()=>{panel.hidden=true;$('openGuide').hidden=false;requestNo++}
$('openGuide').onclick=()=>guideFor()
form.onsubmit=e=>{e.preventDefault();ask(field.value.trim());field.value=''}
const features=[
 'Wireless on-ear headphones for personal music and calls',
 'Galaxy smartphone for everyday apps, photos and messaging',
 'Running shoes for jogging and walking',
 'Smartwatch for activity tracking and timekeeping',
 'Mirrorless camera for photography and video',
 'Laptop for studying, coding and office work',
 '30 L backpack for college and travel',
 'Portable Bluetooth speaker for sharing music','Wireless in-ear earbuds for commuting', 'Ergonomic mouse for desktop work', 'E-reader for digital books', 'Home console for video games', 'Android tablet for sketching and notes', 'Portable storage for file backups', 'Mechanical keyboard for typing', 'Gaming display for a desktop setup', 'Air fryer for crisp snacks', 'Electric kettle for boiling water', 'Insulated flask for hot or cold beverages', 'Glass containers for packed meals', 'Electric cooktop for induction cookware', 'Steam iron for clothes', 'Exercise mat for stretching and floor workouts', 'Badminton racket for court sports']
const words=s=>s.toLowerCase().match(/[a-z0-9]+/g)||[]
// Multinomial naive Bayes with additive smoothing. Each row describes one listing.
const training = busGuide ? [
 'economical affordable lowest cheap budget saver cheapest early earliest first sooner arrive cost save money seating upright',
 'sleep sleeping lie flat bed overnight tired rest comfort comfortable sleeper stretch nap relax',
 'late latest last evening later recline reclining recliner semi after work night departure'
] : [
 'personal private listening music headphones ear wireless calls meetings headset commute quiet sound',
 'smartphone phone mobile calling apps android social texting messaging galaxy handset',
 'running shoes sneakers footwear walks walking jogging jog gym training fitness sports run',
 'watch time wrist tracking heart steps tracker smartwatch wearable fitness activity',
 'camera photographs photography video pictures vlogging recording mirrorless lens shoot portraits',
 'laptop notebook computer work study studying programming coding assignments excel office pc keyboard',
 'backpack bag carry packing travel college books luggage school storage rucksack',
 'speaker portable loud music party parties bluetooth friends outdoor sharing group picnic sound',...features.slice(8)
]
function classify(question){
 const examples=training.map(words)
 const vocab=new Set(examples.flat())
 const terms=words(question).filter(t=>vocab.has(t))
 if(!terms.length)return null
 const scores=examples.map((doc,id)=>({id,score:terms.reduce((sum,t)=>
  sum+Math.log((0.2+doc.filter(w=>w===t).length)/(doc.length+0.2*vocab.size)),0)}))
 scores.sort((a,b)=>b.score-a.score)
 return scores[0].score-scores[1].score>0.6?scores[0].id:null
}

function localAnswer(q,data){
 const text=q.toLowerCase()
 if(busGuide && /hold|lock|how.*book|reserve|booking process/.test(text))
  return 'Select View seats and pick a free seat. It is held for 120 seconds. Press Confirm ticket before time runs out. Grey seats are unavailable. This is a demo.'
 if(!busGuide && /checkout|cart|how.*buy/.test(text))
  return 'Add a product, open Cart, adjust quantities and select Place demo order. Cart snapshots expire in 30 minutes. No money is collected.'
 if(/refund|warranty|baggage|cancel|battery|delivery|processor|return policy|luggage|wifi|ram\b/.test(text))
  return 'That detail is missing from this demo. Please verify it with the provider before making a real purchase.'
 const tokens=words(q).filter(t=>t.length>2&&!['and','the','for','about','with','which','what','can','you','are','this','how'].includes(t))
 const budget=text.replaceAll(',','').match(/(?:under|below|less than|budget|within|max|₹)\s*(?:rs\.?\s*|₹)?(\d+)(k)?/)
 const cap=budget?Number(budget[1])*(budget[2]?1000:1):Infinity
 const exact=data.filter(x=>text.includes(x.name.toLowerCase()))
 const found=exact.length?exact:data.filter(x=>words(x.name+' '+x.detail).some(w=>tokens.includes(w)||tokens.includes(w+'s')||(w.endsWith('s')&&tokens.includes(w.slice(0,-1)))))
 const prediction=classify(q)
 if(!found.length && prediction!==null && !/cheap|latest|earliest|compare/.test(text))found.push(data[prediction])
 let matches=found.length?found:selected!==null&&!budget&&!/compare|cheap|all|discount|earliest|latest/.test(text)?[data[selected]]:data
 if(!found.length&&selected===null&&!budget&&!/compare|cheap|all|discount|earliest|latest|available|seats|price|best|recommend|depart|fare|stock|options/.test(text))return 'Try asking for a name, a price limit or a comparison. I only have information from this demo.'
 matches=matches.filter(x=>x.price<=cap)
 if(!matches.length)return 'No matches in that budget. Try a higher limit.'
 if(/discount/.test(text))matches.sort((a,b)=>b.off-a.off)
 else if(/earliest|latest|depart/.test(text)&&busGuide)matches.sort((a,b)=>a.id-b.id)
 else matches.sort((a,b)=>a.price-b.price)
 if(/latest/.test(text))matches.reverse()
 if(/cheap|biggest|earliest|latest/.test(text))matches=matches.filter(x=>x.left>0).slice(0,1)
 if(!matches.length)return 'No available options right now.'
 if(matches.length===1)selected=matches[0].id
 return matches.map(x=>x.name+' · '+money(x.price)+'\n'+x.detail+' · '+x.left+(busGuide?' seats left':' in stock · '+x.off+'% off')).join('\n\n')
}
async function facts(){
 if(!busGuide)return (await api('products')).map(([id,name,c,price,mrp,icon,left])=>({id,name,price,left,detail:c+' · '+features[id],off:Math.round(100-price*100/mrp)}))
 return Promise.all(buses.map(async(name,id)=>({id,name,price:[799,1099,949][id],detail:['AC Seater 19:30 → 05:00','AC Sleeper 21:00 → 06:30','AC Semi-sleeper 22:45 → 08:15'][id]+' next day',left:50-new Set(await api('seats',{trip:route+'|'+id})).size})))
}
async function ask(question){
 if(!question)return
 if(busGuide&&currentRoute!==route)guideFor()
 const turn=++requestNo
 message(question,true)
 const line=message('Checking availability…')
 try{
  const data=await facts()
  if(turn!==requestNo){line.remove();return}
  let answer=localAnswer(question,data)
  $('mode').textContent='Offline AI · Demo data'
  try{
   if(window.LanguageModel && await LanguageModel.availability()==='available'){
    const model=await LanguageModel.create()
    try{
     const result=await model.prompt('You are a concise demo '+titleText+'. Answer in English in 70 words or fewer using only these facts. Prices are INR. No real transactions. Do not invent specifications or policies. If unknown say so. '+(busGuide?'Holds last 120 seconds. Route: '+currentRoute:'Carts last 30 minutes.')+' Data: '+JSON.stringify(data)+' Selected ID: '+selected+' Previous question: '+previous+' Question: '+question)
     if(result&&turn===requestNo){answer=result;$('mode').textContent='On-device AI · Demo data'}
    }finally{model.destroy()}
   }
  }catch{/* Keep the local response if the browser model is unavailable. */}
  previous=question
  line.textContent=answer
 }catch{line.textContent='Could not check availability. Refresh and try again.'}
 $('messages').scrollTop=$('messages').scrollHeight
}

