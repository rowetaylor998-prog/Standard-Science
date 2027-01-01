(() => {
  'use strict'
  const $ = id => document.getElementById(id)
  const front = ['VI', 'VII', 'VIII', 'IX', 'X', 'XI']
  const coverage = document.body.dataset?.pages || '1–19'
  const pages = [...front,...coverage.split(',').flatMap(span=>{
    const [a,b=a]=span.split('–').map(Number)
    return Array.from({length:b-a+1},(_,i)=>String(a+i))
  })]
  window.studyPages=pages
  const hasGuide = () => !!$('preface')
  const panel = $('panel'), inner = $('inner')
  let pdfFile = '', current = 'VI', target = 'preface'
  const inBook = p => front.includes(p) || (/^[1-9]\d{0,2}$/.test(p) && +p <= 630)
  const physical = p => front.includes(p) ? 9+front.indexOf(p) : Number(p)+23
  const local = document.body.classList.contains('standalone')
  const placeKey = 'standard_science_taocp-1-3e-zh_position_v1'
  let last=''
  try{last=window.localStorage.getItem(placeKey)||''}catch{}
  function remember(p){
    if(last===p)return
    last=p
    try{window.localStorage.setItem(placeKey,p)}catch{}
  }
  function resume(){
    $('progress').hidden=!hasGuide()||!pages.includes(last)
    if($('progress').hidden)return
    const heading=$('p'+last)?.querySelector('a')
    $('resume').href='#p'+last
    $('resume').textContent='续读第 '+last+' 页　'+(heading?heading.textContent:'')+' ›'
  }
  if(local){
    const ss = document.querySelector('.ss')
    ss.href = '#contents'
    ss.title = '返回本卷目录'
  }
  function updateNotice(){
    $('edition').textContent = hasGuide()
      ? (coverage==='1–630'?'原创研读稿 · 前言 VI–XI 与第 1–630 页。按中译本页码对照，题解和索引由本稿自编。':'原创研读稿 · 前言与第 '+coverage.replaceAll(',', '、')+' 页。其余可对照本地原书。')
      : '按中译本印刷页码编排。载入研读稿，或选择本地 PDF 阅读。'
    $('load').hidden = hasGuide()
  }
  function show(title, content){
    $('heading').textContent = title
    inner.innerHTML = content
    if(!panel.open) panel.showModal()
  }
  $('close').onclick = () => panel.close()
  panel.addEventListener('click', e => {
    if(e.target === panel){
      const rect = panel.getBoundingClientRect()
      if(e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) panel.close()
    }
  })
  function compare(p){
    if(!inBook(p)) return
    const filePage = physical(p)
    show('对照原书', '<p>印刷页 <b>'+p+'</b>　／　PDF 第 <b>'+filePage+'</b> 页</p>'+
      '<p>适用第三版中文扫描本（657 页）。只在浏览器本地打开，文件不会上传。</p>'+
      '<label>选择本地 PDF<input type="file" id="pdf" accept=".pdf,application/pdf"></label>'+
      '<p id="pdfInfo" role="status"></p><a id="openPDF" class="action" href="#" target="_blank" rel="noopener" hidden>在新标签页打开 ↗</a>'+
      '<p>部分手机浏览器无法自动定位，请在阅读器中输入 PDF 页序。</p>')
    function offer(){
      $('openPDF').href = pdfFile+'#page='+filePage+'&view=FitH'
      $('openPDF').hidden = false
      $('pdfInfo').textContent = '已连接本地文件。'
    }
    if(pdfFile) offer()
    $('pdf').onchange = async e => {
      const f=e.target.files[0]
      if(!f) return
      const signature = await f.slice(0,5).text()
      if(!$('pdfInfo')) return
      if(signature !== '%PDF-'){
        $('pdfInfo').textContent='未识别到 PDF 文件，请重新选择。'
        $('openPDF').hidden=true
        return
      }
      if(pdfFile) URL.revokeObjectURL(pdfFile)
      pdfFile=URL.createObjectURL(new Blob([f],{type:'application/pdf'}))
      offer()
    }
  }
  function loadGuide(dest='preface', p='VI'){
    target=dest
    show('载入本地研读稿',
      '<p>选择配套的 <b>TAOCP-1-Guide.html</b>。仅在当前页面校验并读取，刷新后需重新选择。</p>'+
      '<input type="file" id="notesFile" accept=".html,text/html" aria-label="选择研读稿"><p class="err" id="err" role="alert"></p>'+
      '<button id="instead" class="action">对照原书 · '+p+'</button>')
    $('instead').onclick = ()=>compare(p)
    $('notesFile').onchange = async e => {
      const file=e.target.files[0]
      if(!file) return
      const error=$('err')
      try{
        if(!window.crypto?.subtle) throw Error('当前连接无法校验文件。请直接在浏览器打开配套 HTML。')
        if(file.size>18000000) throw Error('请选择本卷配套的 HTML 研读稿。')
        const body=(await file.text()).split('<!--guide:start-->')[1]?.split('<!--guide:end-->')[0]
        if(!body) throw Error('没有找到配套研读稿。')
        const sum=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body))
        const hex=Array.from(new Uint8Array(sum),b=>b.toString(16).padStart(2,'0')).join('')
        if(hex!==document.body.dataset.digest) throw Error('这份稿件与阅读器版本不符。请直接打开下载的 HTML。')
        if(!error.isConnected||!panel.open)return
        // Only accept a fragment with the exact digest published by the site.
        $('chapters').innerHTML=body
        updateNotice(); initLabs(); panel.close()
        window.taocpNotes?.mount()
        window.mountExperiments?.()
        navigate(target)
      }catch(err){error.textContent=err.message}
    }
  }
  function navigate(id){
    if(location.hash==='#'+id) render()
    else location.hash=id
  }
  let searchIndex
  const normalize=s=>s.toLocaleLowerCase().replace(/\s+/g,' ').trim()
  // Keep the visual math and its TeX alternative from appearing twice
  // in a search excerpt. The alternative stays available for exact searches.
  function excerpt(el,row){
    if(el.nodeType===3)return el.data
    if(el.nodeType!==1)return ''
    if(el.localName==='annotation'){
      row.tex+=' '+el.textContent
      return ''
    }
    const pieces=Array.from(el.childNodes,node=>excerpt(node,row))
    if(el.localName==='msup')return pieces[0]+'^('+pieces[1]+')'
    if(el.localName==='msub')return pieces[0]+'_('+pieces[1]+')'
    if(el.localName==='msubsup')return pieces[0]+'_('+pieces[1]+')^('+pieces[2]+')'
    if(el.localName==='msqrt')return '√('+pieces.join('')+')'
    if(el.localName==='mfrac'){
      return el.getAttribute('linethickness')==='0'?'C('+pieces.join(',')+')':'('+pieces.join(')/(')+')'
    }
    return pieces.join(/^(tr|tbody|thead|table|details|mtr|mtable)$/.test(el.localName)?' ':'')
  }
  function getIndex(){
    if(searchIndex)return searchIndex
    const rows=[]
    for(const article of $('chapters').querySelectorAll('article')){
      const section=article.querySelector('h2')?.textContent||''
      let row=null
      for(const el of article.children){
        if(el.classList.contains('folio')){
          row={page:el.id.slice(1),title:el.querySelector('a').textContent,section,text:'',tex:''}
          rows.push(row)
        }else if(row&&!el.matches('nav,.pairlink')){
          if(el.matches('figure')){
            row.text+=' '+(el.dataset.label||'')+' '+(el.querySelector('figcaption')?.textContent||'')
          }else row.text+=' '+excerpt(el,row)
        }
      }
    }
    for(const r of rows){
      r.text=r.text.replace(/\s+/g,' ').trim()
      r.normal=normalize(r.section+' '+r.title+' '+r.text+' '+r.tex)
      delete r.tex
    }
    return searchIndex=rows
  }
  function jump(){
    show('查找与跳页',
      '<form id="jumpForm"><label>印刷页 <input aria-label="印刷页码" type="number" min="1" max="630" required value="'+(front.includes(current)?1:current)+'" id="number"> 页</label><button class="action" type="submit">前往</button></form>'+
      '<div class="nearby"><button id="prevPage">‹ 上一页</button><button id="nextPage">下一页 ›</button></div>'+
      '<div id="navigator"><div class="pagerhead"><button id="earlier">‹ 上一组</button><span id="pgspan"></span><button id="later">下一组 ›</button></div><div id="pagegrid" class="pages"></div></div>'+
      (hasGuide()?'<label class="searchfield">卷内查找<input id="searchbook" type="search" placeholder="例如　斐波那契、MIX、二叉树" autocomplete="off"></label><div id="searchresults"></div>':'<p>载入配套研读稿后可使用全文检索。</p>'))
    let group=Math.floor(Math.max(0,pages.indexOf(current))/30)
    const pageIndex=pages.indexOf(current)
    for(const [id,i] of [['prevPage',pageIndex-1],['nextPage',pageIndex+1]]){
      $(id).disabled=i<0||i>=pages.length
      $(id).onclick=()=>{if(pages[i]){panel.close();goPage(pages[i])}}
    }
    function grid(){
      const slice=pages.slice(30*group,30*group+30)
      $('pgspan').textContent=slice[0]+' – '+slice.at(-1)
      $('earlier').disabled=!group
      $('later').disabled=(group+1)*30>=pages.length
      $('pagegrid').innerHTML=slice.map(p=>'<a href="#p'+p+'"'+(current===p?' aria-current="page"':'')+'>'+p+'</a>').join('')
      inner.querySelectorAll('.pages a').forEach(a=>a.onclick=e=>{
        e.preventDefault();panel.close();goPage(a.textContent)
      })
    }
    $('earlier').onclick=()=>{group--;grid()}
    $('later').onclick=()=>{group++;grid()}
    grid()
    $('jumpForm').onsubmit=e=>{
      e.preventDefault()
      const p=String(+$('number').value)
      panel.close()
      pages.includes(p)?goPage(p):compare(p)
    }
    if(!hasGuide())return
    const field=$('searchbook'),results=$('searchresults')
    field.oninput=()=>{
      const words=normalize(field.value).split(' ').filter(Boolean)
      results.replaceChildren()
      $('navigator').hidden=!!words.length
      if(!words.length)return
      const matches=getIndex().filter(r=>words.every(word=>r.normal.includes(word)))
      const count=document.createElement('p')
      count.textContent='找到 '+matches.length+' 页'
      results.appendChild(count)
      for(const row of matches){
        const a=document.createElement('a'), snippet=document.createElement('small')
        a.href='#p'+row.page
        a.textContent='〔'+row.page+'〕 '+row.title
        const pos=Math.max(0,normalize(row.text).indexOf(words[0])-19)
        const clip=(pos?'…':'')+row.text.slice(pos,pos+82)+(row.text.length>pos+82?'…':'')
        const hit=normalize(clip).indexOf(words[0])
        if(hit<0)snippet.textContent=clip
        else{
          const term=document.createElement('mark')
          term.textContent=clip.slice(hit,hit+words[0].length)
          snippet.append(clip.slice(0,hit),term,clip.slice(hit+words[0].length))
        }
        a.appendChild(snippet)
        a.onclick=e=>{e.preventDefault();panel.close();goPage(row.page)}
        results.appendChild(a)
      }
    }
  }
  function goPage(p){
    if(hasGuide())navigate('p'+p)
    else loadGuide('p'+p,p)
  }
  $('load').onclick=()=>loadGuide()
  $('original').onclick=()=>compare(current)
  $('chapters').addEventListener('click',e=>{
    const button=e.target.closest('.original-page')
    if(button)compare(button.dataset.page)
  })
  $('go').onclick=$('here').onclick=jump
  $('compare').onclick=()=>compare(current)
  $('toc').addEventListener('click',e=>{
    const a=e.target.closest('a')
    if(!a || e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return
    const p=a.dataset.page
    if(!a.classList.contains('study')||!hasGuide()){
      e.preventDefault()
      if(a.classList.contains('study')) loadGuide(a.hash.slice(1),p)
      else compare(p)
    }
  })
  function initLabs(){
    if(!hasGuide())return
    const form=$('gcd-form')
    function gcd(){
      let a=Number($('m').value),b=Number($('n').value)
      if(!form.checkValidity() || !Number.isSafeInteger(a) || !Number.isSafeInteger(b))return
      let steps=0,rows=''
      while(b>0){
        const r=a%b
        rows+='<tr><td>'+a+'</td><td>'+b+'</td><td>'+Math.floor(a/b)+'</td><td>'+r+'</td></tr>'
        a=b;b=r;steps++
      }
      $('trace').innerHTML='<div class="tab"><table><thead><tr><th>被除数</th><th>除数</th><th>商</th><th>余数</th></tr></thead><tbody>'+rows+'</tbody></table></div><strong>最大公因数为 '+a+'，共取余 '+steps+' 次。</strong>'
    }
    form.onsubmit=e=>{e.preventDefault();gcd()}
    form.oninput=()=>{$('trace').textContent='按「演算」查看新结果。'}
    gcd()
    function square(){
      const n=Number($('side').value),w=250/n
      let boxes=''
      for(let i=0;i<n;i++)for(let j=0;j<n;j++){
        const d=Math.max(i,j)
        const color=d===n-1?'#ab3c28':(d%2?'#9fb1b3':'#d8e3df')
        boxes+='<rect x="'+(5+w*i)+'" y="'+(5+w*j)+'" width="'+w+'" height="'+w+'" fill="'+color+'" stroke="white" stroke-width="1.8"/>'
      }
      $('square').innerHTML=boxes
      $('len').textContent=n
      $('area').textContent=(n-1)+'² + '+(2*n-1)+' = '+n+'² = '+n*n
      $('square').setAttribute('aria-label','边长为 '+n+' 的正方形，外层新增 '+(2*n-1)+' 格。')
    }
    $('side').oninput=square
    square()
  }
  let active=null,marks=[]
  function updatePage(){
    if(!marks.length) return
    const cutoff=Math.min(160,window.innerHeight*.23)
    let marker=marks[0]
    for(const el of marks)if(el.getBoundingClientRect().top<=cutoff)marker=el
    if(window.scrollY+innerHeight>=document.documentElement.scrollHeight-2){
      const chosen=marks.find(n=>n.id===location.hash.slice(1) && n.getBoundingClientRect().top>=0)
      marker=chosen||marks[marks.length-1]
    }
    current=marker.id.slice(1)
    remember(current)
    $('here').textContent='第 '+current+' 页'
    $('annotate').setAttribute('data-page',current)
    $('compare').textContent='原书 '+current
  }
  function render(){
    const id=location.hash.slice(1)||'contents'
    let anchor=$(id)
    if(!anchor || !anchor.closest('.reader,#contents'))anchor=$('contents')
    active=anchor.closest('.reader,#contents')
    for(const section of document.querySelectorAll('.reader,#contents'))section.hidden=section!==active
    const home=active.id==='contents'
    if(home)resume()
    document.body.classList.toggle('reading',!home)
    const reading=active.matches('article')
    marks=Array.from(active.querySelectorAll('.folio'))
    $('dock').hidden=!reading
    const next=reading?active.querySelector('.foot a:last-child')?.getAttribute?.('href')?.slice(1):''
    $('down').textContent=next&&next!=='contents'?'下一节 ›':'回目录 ›'
    $('down').onclick=()=>navigate(next||'contents')
    $('compare').textContent='对照原书'
    if(!reading) current='VI'
    document.title=(home?'目录':active.id==='preface'?'前言':active.querySelector('h2').textContent)+' · 计算机程序设计艺术 · 第 1 卷'
    if(active===anchor) window.scrollTo(0,0)
    else {
      const closed=anchor.closest?.('details')
      if(closed?.tagName==='DETAILS')closed.open=true
      anchor.scrollIntoView({block:'start'})
    }
    updatePage()
    if(id.startsWith('pdf-')) compare(id.slice(4))
    else if(!hasGuide() && anchor.id!==id){
      const link=Array.from($('toc').querySelectorAll('a.study')).find(a=>a.hash==='#'+id)
      if(link)loadGuide(id,link.dataset.page)
      else if(id.startsWith('p')&&pages.includes(id.slice(1)))loadGuide(id,id.slice(1))
    }
  }
  let pending=false
  window.addEventListener('scroll',()=>{
    if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;updatePage()})}
  },{passive:true})
  window.addEventListener('resize',updatePage)
  window.addEventListener('hashchange',render)
  document.addEventListener('click',e=>{
    const a=e.target.closest('a')
    if(!e.defaultPrevented && a && a.getAttribute('href')===location.hash && location.hash){
      e.preventDefault();render()
    }
  })
  if('scrollRestoration' in history)history.scrollRestoration='manual'
  initLabs();updateNotice();render()
})()
