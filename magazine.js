(() => {
  const {articles,sections,editors} = issue
  const articleLabels = ['Những dấu mốc', 'Nguyễn Minh Châu', 'Nguyễn Huy Thiệp', 'Người ở bến sông Châu', 'Nguyễn Ngọc Tư','Phạm Thị Hoài']
  const ids = articles.map((_,i)=>i)
  const fromVolume = v => ids.filter(i=>articles[i].section===v)
  const iconPaths = {
    search:'<circle cx="10.4" cy="10.4" r="7.8"/><path d="m16.5 16.5 5 5"/>',
    saved:'<path d="M5 21V4a1.5 1.5 0 0 1 1.5-1.5h11A1.5 1.5 0 0 1 19 4v17L12 17Z"/>',
    book:'<path d="M12 6Q8 2.8 2 4.5v15q6-1.7 10 1.4 4-3.1 10-1.4v-15Q16 2.8 12 6v15"/>',
    list:'<path d="M8 5h13M8 12h13M8 19h13M3 5h.4M3 12h.4M3 19h.4" stroke-width="2"/>',
    left:'<path d="M21 12H3m7-7-7 7 7 7"/>',
    right:'<path d="M3 12h18m-7-7 7 7-7 7"/>',
    close:'<path d="M5 5l14 14M19 5 5 19"/>',
    expand:'<path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/>',
    top:'<path d="M12 21V4m-7 7 7-7 7 7"/>'
  }
  const icon = name => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name]}</svg>`
  const names = {toc:'Mục lục',search:'Tìm kiếm',saved:'Bài đã lưu',editors:'Ban biên tập'}
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const data = {
    read(key, fallback) {
      try{return JSON.parse(localStorage.getItem('machvan-01-'+key)) ?? fallback}catch{return fallback}
    },
    write(key, value) {
      try{localStorage.setItem('machvan-01-'+key,JSON.stringify(value))}catch{}
    }
  }
  const saved = new Set(data.read('saved',[]).filter(i=>ids.includes(i)))
  let size = data.read('font',19)
  const memory = data.read('spreads',{})
  const last = data.read('last',{})
  let current = null, returnTimer, busy = false
  const detail = q('#detailPanel')
  const close = q('#closeButton')
  const menuBtn = q('#menuButton')
  const tickets = q('.ticket-button')
  const brand = q('.brand')
  const body = document.body
  const menu = q('#menuLayer')
  const label = (el,t) => { el.title=t; el.setAttribute('aria-label',t) }

  // Keep the showcase's menu animation and replace its sample destinations.
  tickets.innerHTML=icon('list')+' Mục lục'
  tickets.dataset.popup='toc'
  menuBtn.before(tickets)
  tickets.insertAdjacentHTML('beforebegin', ['search','saved'].map(k=>
    `<button class="tool" data-popup="${k}" title="${names[k]}" aria-label="${names[k]}">${icon(k)}</button>`).join(''))
  q('.menu-list').innerHTML = Object.keys(names).map(k=>
    `<li><a href="#" class="menu-link" data-popup="${k}" data-menu-close>${names[k]}</a></li>`).join('')
  new MutationObserver(()=>{
    const active=body.dataset.menu==='open'
    menuBtn.setAttribute('aria-label',active?'Đóng trình đơn':'Mở trình đơn')
    gallery.inert=active||current!==null
    detail.inert=active||body.dataset.mode!=='detail'
    close.inert=active
    if(active) q('.menu-link').focus({preventScroll:true})
    else menuBtn.focus({preventScroll:true})
  }).observe(body,{attributes:true,attributeFilter:['data-menu']})

  const leaf = side => `<section class="paper ${side}">
    <div class="running-title"></div>
    <div class="typeset"></div>
    <div class="folio"></div>
  </section>`
  detail.removeAttribute('aria-live')
  detail.innerHTML=`<div class="part-tabs"></div>
    <div class="spread">
      ${leaf('left')}${leaf('right')}
    </div>
    <button class="paging prev" data-step="-1" aria-label="Trang trước" title="Trang trước (←)">${icon('left')}</button>
    <button class="paging next" data-step="1" aria-label="Trang sau" title="Trang sau (→)">${icon('right')}</button>
    <div class="reading-tools">
      <div><button data-size="-1" aria-label="Giảm cỡ chữ">A−</button>
      <button data-size="1" aria-label="Tăng cỡ chữ">A+</button></div>
      <div class="seek"><output aria-live="polite"></output><input type="range" min="0" step="2" value="0" aria-label="Chuyển trang"></div>
      <div><button data-keep>${icon('saved')}</button>
      <button data-expand aria-label="Phóng to sách" title="Phóng to sách">${icon('expand')}</button></div>
    </div>`
  const spread=q('.spread'), papers=qa('.paper'), range=q('.seek input')
  let sheets=[], spreadIndex=0, selected=null, turning=null, resizeTimer, opening=false
  label(close,'Đóng sách (Esc)')
  close.innerHTML=icon('close')+' Đóng sách'
  const popup=document.createElement('dialog')
  popup.className='popup'
  popup.setAttribute('aria-labelledby','popup-title')
  body.append(popup)
  const tabs=q('.part-tabs')
  const searchText = s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('đ','d').replace(/\s+/g,' ').trim()
  const index = articles.map(a=>searchText([a.title,a.subtitle,a.author,sections[a.section],a.body.replace(/<[^>]*>/g,'')].join(' ')))
  function updateSaved(){
    const savedButton=q('[data-keep]')
    const on=saved.has(current)
    savedButton.setAttribute('aria-pressed',String(on))
    label(savedButton,on?'Bỏ lưu bài':'Lưu bài viết')
    q('[data-popup=saved]').classList.toggle('marked',saved.size>0)
  }
  function updateFont(){
    document.documentElement.style.setProperty('--size',size+'px')
    q('[data-size="-1"]').disabled=size<=16
    q('[data-size="1"]').disabled=size>=26
  }
  // Break long paragraphs at a word boundary without losing inline emphasis or links.
  function splitParagraph(p,box){
    const walker=document.createTreeWalker(p, NodeFilter.SHOW_TEXT)
    const ends=[]
    for(let n=walker.nextNode();n;n=walker.nextNode()){
      for(const m of n.data.matchAll(/\s+/g)) ends.push([n,m.index+m[0].length])
    }
    const fragment=document.createRange()

    let lo=0,hi=ends.length-1,fit=-1
    const piece=p.cloneNode(false)
    piece.classList.add('continued')
    p.replaceWith(piece)
    fragment.selectNodeContents(p)
    while(lo<=hi){
      const mid=(lo+hi)>>1
      fragment.setEnd(...ends[mid])
      piece.replaceChildren(fragment.cloneContents())
      if(box.scrollHeight<=box.clientHeight){fit=mid;lo=mid+1}
      else hi=mid-1
    }
    if(fit<0){piece.replaceWith(p);return false}
    // Avoid a single trailing word on the next page.
    if(fit>8 && ends.length-fit<5)fit-=5
    fragment.setEnd(...ends[fit])
    piece.replaceChildren(fragment.extractContents())
    p.classList.add('continuation')
    return true
  }

  function paginate(){
    const a=articles[current]
    const manuscript=document.createElement('div')
    manuscript.innerHTML=`<header class="article-title"><h2>${a.title}</h2>
      ${a.subtitle?`<p class="sub">${a.subtitle}</p>`:''}
      <div class="byline">${[a.author,a.minutes+' phút đọc'].filter(Boolean).join(' &nbsp;·&nbsp; ')}</div>
      </header>${a.body}`
    const box=q('.typeset',papers[0])
    box.replaceChildren()
    const pages=[]
    function finish(){
      const nodes=Array.from(box.children)
      if(!nodes.length)return
      pages.push(nodes)
      box.replaceChildren()
    }
    for(const block of Array.from(manuscript.children)){
      // Reserve the illustration's size before it loads to keep page numbers stable.
      for(const img of qa('img',block)){
        img.style.setProperty('--ratio',img.getAttribute('width')/img.getAttribute('height'))
      }
      while(true){
        const previous=box.lastElementChild
        const space=previous?box.clientHeight-(previous.offsetTop+previous.offsetHeight):box.clientHeight
        box.append(block)
        if(box.scrollHeight<=box.clientHeight)break
        if(previous && block.matches('.figures')){
          // A slightly smaller illustration often keeps its caption beside the text.
          const images=qa('img',block)
          const height=Math.max(...images.map(img=>img.offsetHeight))
          const available=height-(box.scrollHeight-box.clientHeight)-3
          if(available>=height*.68){
            for(const img of images)img.style.maxHeight=available+'px'
            if(box.scrollHeight<=box.clientHeight)break
            for(const img of images)img.style.maxHeight=''
          }
        }
        if(block.matches('p') && space>size*4.2 && splitParagraph(block,box)){
          finish()
          continue
        }
        if(!previous){
          // Isolated long headings and captions can use a slightly smaller type size.
          let scale=1
          while(box.scrollHeight>box.clientHeight && scale>.5){
            scale-=.04
            block.style.fontSize=scale+'em'
          }
          break
        }
        block.remove()
        const carry=[]
        while(box.lastElementChild?.matches('h3,h4') && box.childElementCount>1){
          carry.unshift(box.lastElementChild)
          box.lastElementChild.remove()
        }
        finish()
        box.append(...carry)
      }
    }
    finish()
    return pages
  }

  function remember(){
    if(current===null||!sheets.length)return
    memory[current]={page:spreadIndex, count:sheets.length,
      offset:sheets.slice(0,spreadIndex).flat().reduce((sum,node)=>sum+node.textContent.length,0)}
    data.write('spreads',memory)
    data.write('last',last)
  }
  function layout(){
    if(current===null)return
    cancelFlip()
    sheets=paginate()
    const pos=memory[current]
    spreadIndex=0
    if(pos?.count===sheets.length)spreadIndex=pos.page
    else if(pos){
      let offset=0
      for(let n=0;n<sheets.length;n++){
        offset+=sheets[n].reduce((sum,node)=>sum+node.textContent.length,0)
        if(offset>pos.offset){spreadIndex=n-n%2;break}
      }
    }
    renderPages()
    if(!pos)remember()
  }
  function renderPages(){
    const v=articles[current].section
    papers.forEach((paper,j)=>{
      const number=spreadIndex+j
      const page=sheets[number]
      const area=q('.typeset',paper)
      q('.running-title',paper).textContent=j?sections[v]:'Mạch Văn   ·   Quyển '+roman[v]
      q('.folio',paper).textContent=page?number+1:'❦'
      area.replaceChildren(...(page||[]))
      if(!page){
        const next=fromVolume(v).find(id=>id!==current)
        area.innerHTML=`<div class="colophon"><img src="assets/mark.svg" alt=""><em>Mạch Văn</em>
        ${next==null?'':`<button data-read="${next}">${articleLabels[next]} ${icon('right')}</button>`}
        <button data-popup="toc">Mục lục</button></div>`
      }
    })
    range.max=(sheets.length-1)&~1
    range.value=spreadIndex
    range.style.setProperty('--progress',100*spreadIndex/Math.max(1,Number(range.max))+'%')
    q('.seek output').textContent='Trang '+(spreadIndex+1)+(spreadIndex+1<sheets.length?' – '+(spreadIndex+2):'')+' / '+sheets.length
    q('.prev').disabled=!spreadIndex
    q('.next').disabled=spreadIndex+2>=sheets.length
  }
  function cancelFlip(){
    if(!turning)return
    q('.underleaf')?.remove()
    turning.remove()
    turning=null
    papers.forEach(p=>p.style.visibility='')
  }
  // Two printed faces share a hinge. The page beneath is already in place.
  function flip(previousPages,forward){
    if(motion.matches)return
    const front=previousPages[forward?1:0]
    const beneath=previousPages[forward?0:1]
    beneath.classList.add('underleaf')
    beneath.inert=true
    spread.append(beneath)
    const target=papers[forward?0:1]
    const back=target.cloneNode(true)
    target.style.visibility='hidden'
    const turn=document.createElement('div')
    turn.className='turning '+(forward?'from-right':'from-left')
    turn.inert=true
    turn.append(front,back)
    spread.append(turn)
    turning=turn
    turn.animate([
      {transform:'rotateY(0deg)'},
      {transform:'rotateY('+(forward?-180:180)+'deg)'}
    ],{duration:540,easing:'cubic-bezier(.36,.1,.18,1)',fill:'forwards'}).onfinish=()=>{
      if(turning===turn)cancelFlip()
    }
  }
  function seek(index,animate=true){
    if(opening||current===null)return
    index=Math.min(Number(range.max),Math.max(0,index-index%2))
    if(index===spreadIndex)return
    cancelFlip()
    const forward=index>spreadIndex
    const front=papers.map(p=>p.cloneNode(true))
    spreadIndex=index
    renderPages()
    remember()
    if(animate)flip(front,forward)
  }
  range.oninput=()=>seek(+range.value,false)
  window.addEventListener('resize',()=>{
    clearTimeout(resizeTimer)
    resizeTimer=setTimeout(layout,100)
  })
  document.fonts.addEventListener('loadingdone',()=>{if(current!==null&&!opening)layout()})
  function articleButton(i) {
    const a=articles[i]
    return `<button class="article-link" data-read="${i}"><span>${a.title}
      ${a.subtitle?`<em>${a.subtitle}</em>`:''}
      <small>${[a.author,a.minutes+' phút đọc'].filter(Boolean).join(' &nbsp;·&nbsp; ')}</small>
      </span>${icon('right')}</button>`
  }
  function listMatches(){
    const query=searchText(q('#query').value)
    const results=ids.filter(i=>index[i].includes(query))
    q('.matches').innerHTML=results.length?results.map(articleButton).join(''):'<p class="empty">Không tìm thấy bài viết. Thử tên tác giả hoặc tác phẩm khác.</p>'
    q('.matches').scrollTop=0
  }
  function showPopup(type){
    clearTimeout(returnTimer)
    popup.classList.remove('leaving')
    const lines = {
      toc:()=> sections.map((s,j)=>`<h3>Quyển ${roman[j]} &nbsp; / &nbsp; ${s}</h3>${fromVolume(j).map(articleButton).join('')}`).join(''),
      saved:()=>saved.size?[...saved].map(i=>`<div class="saved-row">${articleButton(i)}<button data-remove="${i}" aria-label="Bỏ lưu" title="Bỏ lưu">${icon('saved')}</button></div>`).join(''):'<p class="empty">Bạn chưa lưu bài nào. Nhấn biểu tượng đánh dấu trong lúc đọc để lưu bài.</p>',
      editors:()=>`<ol>${editors.map(e=>'<li>'+e+'</li>').join('')}</ol>`,
      search:()=>''
    }
    popup.innerHTML=`<div class="popup-inner"><div class="popup-title"><h2 id="popup-title">${names[type]}</h2><button data-dismiss aria-label="Đóng">${icon('close')}</button></div>
    ${type==='search'?'<label class="find">'+icon('search')+'<input type="search" id="query" placeholder="Tên bài, tác giả hoặc từ khóa…" aria-label="Tìm kiếm"></label>':''}
    <div class="matches">${lines[type]()}</div></div>`
    if(!popup.open)popup.showModal()
    if(type==='search'){
      q('#query').oninput=listMatches
      listMatches()
      q('#query').focus()
    }
  }
  function dismiss(){
    popup.classList.add('leaving')
    returnTimer=setTimeout(()=>popup.close(),motion.matches?0:180)
  }
  popup.addEventListener('cancel',ev=>{ev.preventDefault();dismiss()})

  function showArticle(i){
    cancelFlip()
    const previous=current
    const a=articles[i], v=a.section
    const group=fromVolume(v)
    const forward=i>previous
    const front=previous!==null?papers.map(p=>p.cloneNode(true)):null
    current=i
    last[v]=i
    if(previous===null){
      tabs.innerHTML=group.length===1?'':group.map((n,k)=>
        `<button data-part="${n}" title="${articles[n].title}"><small>0${k+1}</small>${articleLabels[n]}</button>`).join('')
    }
    qa('[data-part]').forEach(el=>el.setAttribute('aria-pressed',String(+el.dataset.part===i)))
    layout()
    updateSaved()
    if(front)flip(front,forward)
  }

  // Move the actual cover from its shelf position to the spine and rotate it
  // through 180 degrees. Reverse the same motion when returning to the shelf.
  async function bindBook(reverse=false){
    if(motion.matches)return
    opening=true
    body.classList.add('binding')
    const cover=q('.front-cover',selected).cloneNode(true)
    const hinge=document.createElement('div')
    hinge.className='turning from-right board'
    hinge.dataset.volume=selected.dataset.volume
    hinge.style.setProperty('--cover',selected.style.getPropertyValue('--cover'))
    hinge.inert=true
    hinge.append(cover,papers[0].cloneNode(true))
    spread.append(hinge)
    papers[0].style.visibility='hidden'
    const rect=spread.getBoundingClientRect()
    const {x,y,width,height,angle}=origin
    const start=`translate3d(${x-rect.left-rect.width*.75}px,${y-rect.top-rect.height/2}px,0) rotate(${angle}) scale(${width/(rect.width/2)},${height/rect.height})`
    const options={duration:reverse?730:1110,easing:'cubic-bezier(.26,.62,.27,1)',direction:reverse?'reverse':'normal',fill:'both'}
    const slide=spread.animate([
      {transform:start},{transform:'translateX(-17%)',offset:.42},
      {transform:'translateX(0)'}
    ],options)
    const open=hinge.animate([
      {transform:'rotateY(0deg)'},{transform:'rotateY(-5deg)',offset:.31},
      {transform:'rotateY(-180deg)'}
    ],options)
    await open.finished
    slide.cancel()
    hinge.remove()
    papers[0].style.visibility=''
    opening=false
    body.classList.remove('binding')
  }
  let origin
  function captureOrigin(card){
    const r=card.getBoundingClientRect()
    const large=card.matches(':hover')?1.035:1
    return {x:r.x+r.width/2,y:r.y+r.height/2,width:card.offsetWidth*large,
      height:card.offsetHeight*large,angle:getComputedStyle(card).getPropertyValue('--r')}
  }
  async function openArticle(i){
    if(busy||opening)return
    const v=articles[i].section
    if(current!==null&&articles[current].section===v){
      if(current!==i)showArticle(i)
      return
    }
    if(current!==null){
      await closeBook()
      if(!motion.matches)await new Promise(resolve=>setTimeout(resolve,400))
      if(current!==null)return
    }
    selected=cards[v]
    origin=captureOrigin(selected)
    selected.classList.add('away')
    gallery.inert=true
    body.dataset.mode='detail'
    body.dataset.section=v
    detail.inert=false
    detail.setAttribute('aria-hidden','false')
    close.tabIndex=0
    showArticle(i)
    await bindBook()
    close.focus({preventScroll:true,focusVisible:false})
  }
  async function closeBook(){
    if(opening||busy||current===null)return
    busy=true
    cancelFlip()
    if(body.classList.contains('expanded'))setExpanded(false)
    origin=captureOrigin(selected)
    await bindBook(true)
    current=null
    body.dataset.mode='gallery'
    detail.setAttribute('aria-hidden','true')
    detail.inert=true
    close.tabIndex=-1
    selected.classList.remove('away')
    gallery.inert=false
    selected.focus({preventScroll:true,focusVisible:false})
    busy=false
  }
  // Intercept only the original side-panel action, keeping the gallery interactions.
  gallery.addEventListener('click',event=>{
    const card=event.target.closest('.book-card')
    if(!card)return
    event.stopPropagation()
    const v=+card.dataset.volume, group=fromVolume(v)
    openArticle(group.includes(last[v])?last[v]:group[0])
  },true)
  close.addEventListener('click',e=>{e.stopImmediatePropagation();closeBook()},true)
  function setExpanded(on){
    body.classList.toggle('expanded',on)
    q('[data-expand]').innerHTML=icon(on?'left':'expand')
    label(q('[data-expand]'),on?'Thu nhỏ sách':'Phóng to sách')
    layout()
  }
  brand.addEventListener('click',event=>{
    event.preventDefault()
    if(body.dataset.menu==='open')menuBtn.click()
    if(current!==null)close.click()
  })
  document.addEventListener('click',e=>{
    const el=e.target.closest('button,a')
    if(e.target===popup)return dismiss()
    if(!el)return
    const d=el.dataset
    if(d.popup){ e.preventDefault();showPopup(d.popup) }
    else if('dismiss' in d)dismiss()
    else if('part' in d)openArticle(+d.part)
    else if('step' in d)seek(spreadIndex+2*Number(d.step))
    else if('read' in d){
      if(popup.open)dismiss()
      openArticle(+d.read)
    }else if('expand' in d)setExpanded(!body.classList.contains('expanded'))
    else if('size' in d){
      size=Math.max(16,Math.min(26,size+Number(d.size)))
      updateFont()
      layout()
      data.write('font',size)
    }else if('keep' in d||'remove' in d){
      const id='remove' in d?+d.remove:current
      if(saved.has(id))saved.delete(id)
      else saved.add(id)
      data.write('saved',[...saved])
      updateSaved()
      if(popup.open)showPopup('saved')
    }
  })
  document.addEventListener('keydown',e=>{
    if(popup.open){
      if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();dismiss()}
      return
    }
    if(body.dataset.menu==='open')return
    if(current===null)return
    if(e.key==='Escape'){
      e.preventDefault()
      e.stopImmediatePropagation()
      if(body.classList.contains('expanded'))setExpanded(false)
      else closeBook()
      return
    }
    if(e.target===range)return
    const step={ArrowLeft:-2,ArrowRight:2,PageDown:2,PageUp:-2,Home:-Infinity,End:Infinity}[e.key]
    if(step){
      e.preventDefault()
      if(e.altKey && !opening){
        const group=fromVolume(articles[current].section)
        if(group.length===2)openArticle(group[Number(step>0)])
      }else seek(step===Infinity?Number(range.max):step===-Infinity?0:spreadIndex+step)
    }
  },true)
  let wheelTime=0, wheelDistance=0
  detail.addEventListener('wheel', e=>{
    if(popup.open||e.ctrlKey||opening)return
    const now=performance.now()
    if(now-wheelTime<530)return
    wheelDistance+=e.deltaY||e.deltaX
    if(Math.abs(wheelDistance)<45)return
    seek(spreadIndex+2*Math.sign(wheelDistance))
    wheelTime=now
    wheelDistance=0
  },{passive:true})
  spread.addEventListener('click', e=>{
    if(e.target.closest('a,button')||window.getSelection().toString())return
    const r=spread.getBoundingClientRect()
    const x=(e.clientX-r.left)/r.width
    if(x<.065||x>.935)seek(spreadIndex+(x<.5?-2:2))
  })
  updateFont()
  updateSaved()
})()





