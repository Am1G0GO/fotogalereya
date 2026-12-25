const $ = id => document.getElementById(id)
const modal=$('modal'), panel=$('body'), grid=$('grid'), account=$('account')
let db, user='', photos=[], sort='new', csrf=''
function message(e){$('error').textContent=e.message}
function show(html){
  panel.innerHTML=html
  $('error').textContent=''
  if(!modal.open) modal.showModal()
}
$('closeBtn').onclick=()=>modal.close()
async function api(path,data){
  const res=await fetch(API+path,{credentials:'include',...(data?{method:'POST',body:data,headers:{'X-CSRFToken':csrf}}:{})})
  const result=await res.json()
  if(!res.ok) throw Error(result.error||'Ошибка запроса')
  return result
}
function request(req){
  return new Promise((ok,fail)=>{
    req.onsuccess=()=>ok(req.result)
    req.onerror=()=>fail(req.error)
  })
}
async function load(){
  if(API){
    const state=await api('/photos')
    user=state.user
    csrf=state.csrf
    photos=state.photos
  }else{
    user=localStorage.getItem('kadr.author')||''
    photos=await request(db.transaction('photos').objectStore('photos').getAll())
    photos.reverse()
    for(const p of photos) if(p.image instanceof Blob) p.image=URL.createObjectURL(p.image)
  }
  account.textContent=user?'Выйти':'Войти'
  $('info').textContent=(user?'Автор — '+user+'. ':'')+(API?'Откройте снимок, чтобы оценить его.':'Демоверсия · Снимки и оценки сохраняются в этом браузере.')
  render()
}
function rating(p){
  return p.count?'★ '+(Math.round(10*p.sum/p.count)/10).toFixed(1).replace('.',',')+' · '+p.count:'Пока нет оценок'
}
function caption(el,p){
  el.querySelector('img').src=p.image
  el.querySelector('img').alt=p.title
  el.querySelector('strong').textContent=p.title
  el.querySelector('small').textContent=p.author
  const r=el.querySelector('.rating')
  r.textContent=rating(p)
  r.title='Голосов — '+p.count
}
const details='<div class="line"><strong></strong><span class="rating"></span></div><small></small>'
function render(){
  grid.replaceChildren()
  let rows=photos.slice()
  if(sort==='mine') rows=rows.filter(p=>p.mine)
  if(sort==='best') rows.sort((a,b)=>b.sum/(b.count||1)-a.sum/(a.count||1))
  $('total').textContent='Снимков — '+rows.length
  if(!rows.length) grid.textContent=sort==='mine'?'Вы ещё не оценили ни одного снимка.':'Загрузите первый снимок.'
  for(const p of rows){
    const card=document.createElement('article')
    card.innerHTML='<button class="pic"><img loading="lazy"></button>'+details
    caption(card,p)
    card.querySelector('button').onclick=()=>openPhoto(p)
    grid.append(card)
  }
}
document.querySelectorAll('nav button').forEach(btn=>btn.onclick=()=>{
  document.querySelector('.active').classList.remove('active')
  btn.classList.add('active')
  sort=btn.dataset.sort
  render()
})
function openPhoto(p){
  show('<img>'+details+'<p id="choice"></p><div class="stars"></div><button id="submitVote" class="solid" disabled>Оценить</button>')
  caption(panel,p)
  const choice=$('choice'), submit=$('submitVote'), stars=panel.querySelector('.stars')
  if(p.mine){
    choice.textContent='Ваша оценка — '+p.mine
    submit.remove()
    return
  }
  choice.textContent='Как вам снимок?'
  let score=0
  for(let n=1;n<=5;n++){
    const star=document.createElement('button')
    star.textContent='★'
    star.setAttribute('aria-label',n+' из 5')
    star.onclick=()=>{
      score=n
      choice.textContent='Вы выбрали '+n+' из 5'
      Array.from(stars.children).forEach((el,i)=>el.classList.toggle('lit',i<n))
      submit.disabled=false
    }
    stars.append(star)
  }
  submit.onclick=async()=>{
    submit.disabled=true
    try{
      if(API) Object.assign(p,await api('/votes',new URLSearchParams({photo:p.id,score})))
      else{
        const store=db.transaction('photos','readwrite').objectStore('photos')
        const row=await request(store.get(p.id))
        if(!row.mine){
          row.mine=score
          row.sum+=score
          row.count++
          await request(store.put(row))
        }
        Object.assign(p,{mine:row.mine,count:row.count,sum:row.sum})
      }
      render()
      if(modal.open) openPhoto(p)
    }catch(e){
      if(API) try{
        Object.assign(p,await api('/photos/'+p.id))
        render()
        if(p.mine) return openPhoto(p)
      }catch{}
      message(e)
      submit.disabled=false
    }
  }
}
function login(next){
  show('<h2>Вход автора</h2><form><input name="username" required maxlength="60" placeholder="Имя автора">'+(API?'<input type="password" required name="password" placeholder="Пароль">':'<p>Для демоверсии достаточно имени. Оно появится под снимком.</p>')+'<button class="solid">Войти</button></form>')
  panel.querySelector('form').onsubmit=async e=>{
    e.preventDefault()
    const data=new FormData(e.target)
    try{
      if(!data.get('username').trim()) throw Error('Введите имя')
      if(API) await api('/login',data)
      else localStorage.setItem('kadr.author',data.get('username').trim())
      await load()
      modal.close()
      if(next) upload()
    }catch(err){message(err)}
  }
}
account.onclick=async()=>{
  if(!user) return login(false)
  if(API) await api('/logout',new FormData())
  else localStorage.removeItem('kadr.author')
  await load()
}
function upload(){
  if(!user) return login(true)
  show('<h2>Загрузить фото</h2><form>JPEG или PNG до 10 МБ<input type="file" required name="file" accept="image/jpeg,image/png"><img hidden><input name="title" required maxlength="100" placeholder="Название"><button class="solid" disabled>Опубликовать</button></form>')
  const form=panel.querySelector('form'), preview=form.querySelector('img'), btn=form.querySelector('button')
  let file
  form.elements.file.onchange=async e=>{
    btn.disabled=true
    $('error').textContent=''
    preview.removeAttribute('src')
    file=e.target.files[0]
    if(!file) return
    try{
      if(file.size>10485760) throw Error('Размер превышает 10 МБ')
      const bytes=new Uint8Array(await file.slice(0,4).arrayBuffer())
      if(![255,137].includes(bytes[0])||!(bytes.join().startsWith('255,216,255,')||bytes.join()==='137,80,78,71')) throw Error('Выберите JPEG или PNG')
      preview.src=URL.createObjectURL(file)
      await preview.decode()
      preview.hidden=false
      btn.disabled=false
    }catch(err){message(err)}
  }
  form.onsubmit=async e=>{
    e.preventDefault()
    if(btn.disabled) return
    btn.disabled=true
    try{
      const data=new FormData(form), title=data.get('title').trim()
      if(!title) throw Error('Введите название')
      if(API) await api('/photos',data)
      else await request(db.transaction('photos','readwrite').objectStore('photos').add({title,author:user,image:file,count:0,sum:0}))
      document.querySelector('nav button').click()
      await load()
      modal.close()
    }catch(err){message(err);btn.disabled=false}
  }
}
$('upload').onclick=upload
async function start(){
  if(!API){
    const req=indexedDB.open('kadr-gallery-v1',1)
    req.onupgradeneeded=()=>{
      const store=req.result.createObjectStore('photos',{keyPath:'id',autoIncrement:true})
      const titles=['Утро','Глубина','Сквозь листву','Высота','Долина','В тишине']
      for(let i=5;i>=0;i--) store.add({title:titles[i],author:'Unsplash',image:(i+1)+'.jpg',sum:[8,24,17,15,0,9][i],count:[2,5,4,4,0,2][i]})
    }
    db=await request(req)
  }
  await load()
}
start().catch(e=>grid.textContent=e.message)
