(() => {
  'use strict'
  const $ = id => document.getElementById(id)
  const front = ['VI', 'VII', 'VIII', 'IX', 'X', 'XI']
  const pages = [...front, ...Array.from({length:19},(_,i)=>String(i+1))]
  const hasGuide = () => !!$('preface')
  const panel = $('panel'), inner = $('inner')
  let pdfFile = '', current = 'VI', target = 'preface'
  const inBook = p => front.includes(p) || (/^[1-9]\d{0,2}$/.test(p) && +p <= 631)
  const physical = p => front.includes(p) ? 9+front.indexOf(p) : Number(p)+23
  const local = document.body.classList.contains('standalone')
  if(local){
    const ss = document.querySelector('.ss')
    ss.href = '#contents'
    ss.title = '返回本卷目录'
  }
  function updateNotice(){
    $('edition').textContent = hasGuide()
      ? '研读稿 · 前言与正文第 1–19 页。其余条目可对照本地 PDF。'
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
        if(file.size>6000000) throw Error('请选择本卷配套的 HTML 研读稿。')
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
        navigate(target)
      }catch(err){error.textContent=err.message}
    }
  }
  function navigate(id){
    if(location.hash==='#'+id) render()
    else location.hash=id
  }
  function jump(){
    show('按印刷页码跳转',
      '<p>'+(hasGuide()?'研读稿':'本卷研读范围')+'</p><div class="pages">'+
      pages.map(p=>'<a href="#p'+p+'">'+p+'</a>').join('')+'</div>'+
      '<form id="jumpForm"><label>正文 <input aria-label="正文页码" type="number" min="1" max="631" required value="'+(front.includes(current)?1:current)+'" id="number"> 页</label><button class="action" type="submit">前往</button></form><p>超出研读范围时，可选择本地 PDF 对照。</p>')
    $('jumpForm').onsubmit = e=>{
      e.preventDefault()
      const p=String(+$('number').value)
      panel.close()
      if(pages.includes(p)) goPage(p)
      else compare(p)
    }
    inner.querySelectorAll('.pages a').forEach(a=>a.onclick=e=>{
      e.preventDefault();panel.close();goPage(a.textContent)
    })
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
    document.body.classList.toggle('reading',!home)
    const reading=active.matches('article')
    marks=Array.from(active.querySelectorAll('.folio'))
    $('dock').hidden=!reading
    $('down').textContent=active.id==='math'?'回目录 ›':'下一节 ›'
    $('down').onclick=()=>navigate(({preface:'algorithm',algorithm:'math',math:'contents'})[active.id])
    $('compare').textContent='对照原书'
    if(!reading) current='VI'
    document.title=(home?'目录':active.id==='preface'?'前言':active.querySelector('h2').textContent)+' · 计算机程序设计艺术 · 第 1 卷'
    if(active===anchor) window.scrollTo(0,0)
    else anchor.scrollIntoView({block:'start'})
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
