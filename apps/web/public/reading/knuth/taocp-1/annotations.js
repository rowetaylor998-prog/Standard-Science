// TAOCP Vol. 1. No account, telemetry or server-side notebook.
// Anchors use printed folios, logical blocks and UTF-16 text offsets. Keep
// MathML, tables and live figures intact instead of editing their internals.
(() => {
  'use strict'
  const byId = id => document.getElementById(id)
  const articles = byId('chapters'), box = byId('notes'), view = byId('notesView')
  const dock = byId('annotate'), launch = byId('booknotes')
  const book = 'taocp-1-3e-zh'
  const key = 'standard_science_' + book + '_annotations_v1'
  const inks = {amber:'黄', jade:'青', rose:'粉'}
  const pages = window.studyPages
  const valid = ['VI','VII','VIII','IX','X','XI',...Array.from({length:630},(_,i)=>String(i+1))]
  const perArticle = new Map()
  const entries = new Map()
  const atPage = p => byId('p'+p)
  const reading = () => !byId('dock').hidden && !!atPage('VI')
  const uid = () => Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)
  const current = () => dock.dataset.page || 'VI'
  const localFile = !/^https?:$/.test(location.protocol)
  const colors = Object.keys(inks)
  const maxBackup = 6000000
  const maxParts = 100
  const maxSelection = 8000
  const asString = (s,n) => typeof s === 'string' && s.length <= n
  const fresh = (page,parts=[]) => ({page,parts,color:'amber',text:''})
  const label = p => '第 '+p+' 页'
  const quote = n => n.parts.map(part=>part.quote).join('\n')
  const make = (tag,cls='',text=null) => {
    const el=document.createElement(tag)
    if(cls) el.className=cls
    if(text!==null) el.textContent=text
    return el
  }
  function action(title,fn,cls=''){
    const b=make('button',cls,title)
    b.type='button'
    b.addEventListener('click',fn)
    return b
  }
  function group(...children){
    const div=make('div','controls')
    div.append(...children)
    return div
  }
  const hint = text => make('p','hint',text)
  let notes=[], persistent=true, damaged=false, dirty=false, picking=false, editState=null
  let timer, selectionCache, previousFocus, focusTimer, openList=null

  // Accept only data in this book's format. User content never becomes markup.
  function parse(raw){
    if(typeof raw!=='string'||raw.length>maxBackup) throw Error('备份太大或格式有误。')
    const obj=JSON.parse(raw)
    if(!obj || obj.book!==book || obj.version!==1 || !Array.isArray(obj.notes))
      throw Error('需要本卷导出的批注 JSON 文件。')
    const ids=new Set()
    return obj.notes.map(n=>{
      if(!n || !asString(n.id,80) || !/^[a-zA-Z0-9_-]+$/.test(n.id) || ids.has(n.id) ||
          !valid.includes(n.page) || !colors.includes(n.color) || !asString(n.text,5000) ||
          !Number.isSafeInteger(n.time) || n.time<0 || n.time>8640000000000000 ||
          !Array.isArray(n.parts) || n.parts.length>maxParts || (!n.parts.length && !n.text.trim()))
        throw Error('有一条批注无法识别。原记录已保留。')
      ids.add(n.id)
      const parts=n.parts.map(s=>{
        if(!s || !asString(s.key,25) || !/^[IVX0-9]+-[0-9]{1,4}$/.test(s.key) || !valid.includes(s.key.split('-')[0]) ||
            !Number.isSafeInteger(s.start) || s.start<0 || s.start>1000000 ||
            !asString(s.quote,maxSelection) || !s.quote.length)
          throw Error('批注定位信息无效。原记录已保留。')
        return {key:s.key,start:s.start,quote:s.quote}
      })
      if(parts.length && (parts[0].key.split('-')[0]!==n.page || quote({parts}).length>maxSelection))
        throw Error('所选段落或页码与备份不符。')
      return {id:n.id,page:n.page,parts,color:n.color,text:n.text,time:n.time}
    })
  }
  const serialize = list => JSON.stringify({book,version:1,notes:list})
  function restore(){
    let raw
    try{raw=window.localStorage.getItem(key)}
    catch{persistent=false;return}
    if(raw!==null){
      try{notes=parse(raw)}catch{damaged=true;persistent=false;return}
    }
    try{
      const probe=key+'_probe_'+uid()
      window.localStorage.setItem(probe,'1')
      persistent=window.localStorage.getItem(probe)==='1'
      window.localStorage.removeItem(probe)
    }catch{persistent=false}
  }
  function message(text,warn=false){
    clearTimeout(timer)
    const tip=byId('noteToast')
    tip.textContent=text
    tip.classList.toggle('warn',warn)
    tip.hidden=false
    timer=setTimeout(()=>{tip.hidden=true},warn?5800:2300)
  }
  function commit(list,success){
    const raw=serialize(list)
    if(raw.length>maxBackup){
      view.prepend(make('p','warning','批注空间已满。请先导出备份，再精简记录。'))
      return false
    }
    notes=list
    dirty=true
    if(!damaged){
      try{
        window.localStorage.setItem(key,raw)
        persistent=window.localStorage.getItem(key)===raw
        dirty=!persistent
      }catch{persistent=false}
    }
    editState=null
    box.close()
    paint()
    if(persistent) message(success+(localFile?' · 建议定期导出备份':''))
    else if(notes.length) backup('此处无法写入浏览器存储。批注暂存于本页，关闭前务必备份。')
    else message('当前页面的批注已移除。',true)
    return true
  }

  // Each stable content block has a key independent of line wrapping or font size.
  function mount(){
    entries.clear();perArticle.clear()
    for(const article of articles.querySelectorAll('article')){
      let page='', index=0
      const blocks=[];perArticle.set(article,blocks)
      function add(el){
        if(!page || !el) return
        const key=page+'-'+(++index)
        el.dataset.passage=key
        const block={el,page,key};entries.set(key,block);blocks.push(block)
      }
      for(const el of article.children){
        if(el.matches('.folio')){page=el.id.slice(1);index=0}
        else if(el.matches('details')) el.querySelectorAll('summary,p').forEach(add)
        else if(el.matches('p,aside,pre,h3,h5,.eq,figure,.tab')) add(el)
      }
    }
    paint()
  }
  function tokens(block){
    const units=[]
    let text=''
    function push(el,str,atomic){
      if(!str) return
      const from=text.length
      text+=str
      units.push({el,atomic,from,to:text.length})
    }
    function walk(el){
      if(el.nodeType===3) push(el,el.data,false)
      else if(el.nodeType===1 && el.localName==='math'){
        const tex=el.querySelector('annotation')?.textContent
        push(el,tex||el.textContent,true)
      }else if(el.nodeType===1) el.childNodes.forEach(walk)
    }
    const el=block.el
    if(el.matches('figure')){
      push(el,el.querySelector('figcaption')?.textContent.trim()||'图示',true)
    }else if(el.matches('.eq')){
      const no=el.querySelector('a')?.textContent || ''
      push(el,'公式 '+no+'　'+(el.querySelector('annotation')?.textContent || ''),true)
    }else if(el.matches('.tab')){
      const cap=el.querySelector('caption,tr')
      push(el,'表格　'+(cap?.textContent.trim() || ''),true)
    }else walk(el)
    return {units,text}
  }
  function selection(){
    const sel=window.getSelection?.()
    if(!sel||sel.isCollapsed||!sel.rangeCount||!reading()||box.open||picking) return null
    const range=sel.getRangeAt(0)
    if(!articles.contains(range.startContainer)||!articles.contains(range.endContainer))return null
    const parts=[]
    const article=range.startContainer.parentElement?.closest('article')||range.startContainer.closest?.('article')
    for(const block of perArticle.get(article)||[]){
      if(!range.intersectsNode(block.el))continue
      const detail=block.el.closest('details')
      if(detail && !detail.open && !block.el.matches('summary'))continue
      const {units,text}=tokens(block)
      let start=text.length,end=0
      for(const unit of units){
        const node=unit.el
        if(!range.intersectsNode(node))continue
        const a=(!unit.atomic && range.startContainer===node)? unit.from+range.startOffset:unit.from
        const b=(!unit.atomic && range.endContainer===node)? unit.from+range.endOffset:unit.to
        if(b>a){start=Math.min(start,a);end=Math.max(end,b)}
      }
      if(start>=end)continue
      const raw=text.slice(start,end), selected=raw.trim()
      if(selected)parts.push({key:block.key,start:start+raw.indexOf(selected),quote:selected})
    }
    if(!parts.length)return null
    return fresh(entries.get(parts[0].key).page,parts)
  }
  function markElement(el,refs){
    el.setAttribute('data-refs',refs.map(n=>n.id).join(' '))
    el.setAttribute('data-ink',refs[refs.length-1].color)
  }
  function paint(){
    for(const el of articles.querySelectorAll('mark[data-refs]')){
      el.replaceWith(document.createTextNode(el.textContent))
    }
    for(const el of articles.querySelectorAll('[data-refs]')){
      el.removeAttribute('data-refs')
      el.removeAttribute('data-ink')
    }
    articles.querySelectorAll('.noteCount').forEach(el=>el.remove())
    launch.textContent=notes.length?'批注（'+notes.length+'）':'批注'
    const ranges=new Map()
    for(const n of notes)for(const part of n.parts){
      if(!ranges.has(part.key))ranges.set(part.key,[])
      ranges.get(part.key).push({part,n})
    }
    for(const [key,list] of ranges){
      const block=entries.get(key)
      if(!block)continue
      block.el.normalize()
      const {units,text}=tokens(block)
      // A correction before the selected text can change its offset. Only
      // recover an exact, unique match within the same block on the same page.
      const hits=[]
      for(const {part:p,n} of list){
        let from=p.start, length=p.quote.length
        if(text.slice(from,from+length)!==p.quote){
          from=text.indexOf(p.quote)
          if(from<0||text.indexOf(p.quote,from+1)!==-1){
            const trimNumber=s=>s.replace(/^公式 \(\d+\)　/,'')
            if(!block.el.matches('.eq')||!p.quote.startsWith('公式 ')||trimNumber(text)!==trimNumber(p.quote))continue
            from=0;length=text.length
          }
        }
        hits.push({from,to:from+length,n})
      }
      for(const unit of units){
        const inside=hits.filter(h=>h.from<unit.to && h.to>unit.from)
        if(!inside.length) continue
        if(unit.atomic){markElement(unit.el,inside.map(h=>h.n));continue}
        const cuts=[...new Set([unit.from,unit.to,...inside.flatMap(h=>[Math.max(h.from,unit.from),Math.min(h.to,unit.to)])])].sort((a,b)=>a-b)
        const frag=document.createDocumentFragment()
        for(let i=1;i<cuts.length;i++){
          const lo=cuts[i-1],hi=cuts[i],piece=text.slice(lo,hi)
          const refs=inside.filter(h=>h.from<=lo && h.to>=hi).map(h=>h.n)
          if(!refs.length){frag.appendChild(document.createTextNode(piece));continue}
          const mark=make('mark','',piece)
          markElement(mark,refs)
          frag.appendChild(mark)
        }
        unit.el.replaceWith(frag)
      }
    }
    const pageCounts=new Map()
    for(const n of notes)pageCounts.set(n.page,(pageCounts.get(n.page)||0)+1)
    for(const [p,count] of pageCounts){
      const el=atPage(p)
      if(!el) continue
      if(count){
        const b=action(count+' 条批注',()=>listView(p),'noteCount')
        b.setAttribute('aria-label',label(p)+'，'+count+' 条批注')
        el.appendChild(b)
      }
    }
  }

  function resetSelection(){
    selectionCache=null
    dock.textContent='批注'
    dock.classList.remove('selected')
  }
  function show(title,...nodes){
    byId('noteToast').hidden=true
    byId('notesTitle').textContent=title
    view.replaceChildren(...nodes)
    if(!box.open) box.showModal()
    fitDialog()
    box.scrollTop=0
  }
  function setPicking(on){
    picking=on
    document.body.classList.toggle('picking',on)
    byId('pickNote').hidden=!on
    if(on){
      box.close()
      window.getSelection?.()?.removeAllRanges()
      resetSelection()
    }
  }
  function jump(n){
    if(!atPage(n.page)&&atPage('VI')){
      show('版本提示',hint('本版未收录这一页，笔记已保留。请换用更新的研读稿。'),group(action('返回批注',()=>listView())))
      return
    }
    if(!atPage(n.page)){
      show('载入研读稿',hint('请先载入本卷研读稿，再从批注返回文中。'),
        group(action('载入研读稿',()=>{box.close();byId('load').click()},'primary'),action('返回批注',()=>listView())))
      return
    }
    box.close()
    const anchor='p'+n.page
    const match=[...articles.querySelectorAll('[data-refs]')].find(el=>el.getAttribute('data-refs').split(' ').includes(n.id))
    const dest=match||atPage(n.page)
    const detail=dest.closest('details')
    if(detail)detail.open=true
    const focus=()=>requestAnimationFrame(()=>{
      dest.scrollIntoView({block:'center'})
      clearTimeout(focusTimer)
      previousFocus?.classList.remove('noteFocus')
      previousFocus=dest
      dest.classList.add('noteFocus')
      focusTimer=setTimeout(()=>dest.classList.remove('noteFocus'),1700)
      if(!match && n.parts.length) message('原句位置已变化，已返回对应页。',true)
    })
    if(location.hash==='#'+anchor)focus()
    else{
      window.addEventListener('hashchange',focus,{once:true})
      location.hash=anchor
    }
  }
  function excerpt(n){
    const q=make('blockquote','',quote(n))
    q.dataset.ink=n.color
    return q
  }
  function discard(){
    if(!editState || !editState.changed())return true
    return window.confirm('放弃这次未保存的修改？')
  }
  function dismiss(){
    if(!discard())return
    editState=null
    box.close()
  }
  function editor(n){
    if(n.parts.length>maxParts || quote(n).length>maxSelection){
      message('选中文字过长，请缩短到 8000 字以内。',true)
      return
    }
    setPicking(false)
    resetSelection()
    window.getSelection?.()?.removeAllRanges()
    const anchored=!!n.parts.length,editing=!!n.id
    const info=make('div','controls')
    let page=n.page,color=n.color
    if(anchored || editing)info.appendChild(make('strong','',label(page)))
    else{
      const s=make('select')
      s.setAttribute('aria-label','笔记页码')
      for(const key of pages){
        const o=make('option','',label(key))
        o.value=key
        o.selected=key===page
        s.appendChild(o)
      }
      s.onchange=()=>{page=s.value}
      info.append(s,hint('整页笔记'))
    }
    const q=anchored?excerpt(n):null
    const input=make('textarea')
    input.id='noteText'
    input.maxLength=5000
    input.rows=4
    input.setAttribute('aria-label','批注内容')
    input.placeholder=anchored?'写下想法，或留空只做高亮。':'写下这一页的想法…'
    input.value=n.text
    const status=make('p','hint warning')
    status.setAttribute('role','alert')
    const palette=make('div','palette')
    palette.setAttribute('role','radiogroup')
    palette.setAttribute('aria-label','高亮颜色')
    if(anchored){
      palette.appendChild(hint('高亮'))
      for(const c of colors){
        const lab=make('label')
        lab.dataset.ink=c
        const radio=make('input')
        radio.type='radio';radio.name='noteColor';radio.value=c;radio.checked=color===c
        radio.onchange=()=>{if(radio.checked){color=c;q.dataset.ink=color}}
        lab.append(radio,inks[c])
        palette.appendChild(lab)
      }
    }
    const save=()=>{
      const text=input.value.trim()
      if(!anchored&&!text){
        status.textContent='请先写下笔记。'
        input.focus();return
      }
      if(text.length>5000){status.textContent='批注请控制在 5000 字以内。';return}
      const next={id:n.id||uid(),page,parts:n.parts,text,time:Date.now(),color}
      commit([...notes.filter(m=>m.id!==n.id),next],editing?'已更新批注':text?'已保存批注':'已保存高亮')
    }
    const saveBtn=action(editing?'保存修改':'保存批注',save,'primary')
    input.oninput=()=>{
      status.textContent=''
      saveBtn.textContent=anchored&&!input.value.trim()?'保存高亮':editing?'保存修改':'保存批注'
    }
    input.oninput()
    input.onkeydown=e=>{
      if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!e.isComposing){e.preventDefault();save()}
    }
    const actions=group(saveBtn,action('取消',dismiss))
    if(editing){
      const del=action('删除',()=>{
        const confirm=action('确定删除',()=>commit(notes.filter(item=>item.id!==n.id),'已删除批注'),'warning')
        actions.replaceChildren(make('span','','删除这条批注？'),confirm,
          action('保留',()=>actions.replaceChildren(...initial)))
      },'warning')
      actions.appendChild(del)
    }
    const initial=[...actions.children]
    const all=action('全部批注',()=>{if(discard())listView()})
    info.appendChild(all)
    openList=null
    editState={changed:()=>input.value!==n.text || color!==n.color || page!==n.page}
    const content=[info]
    if(q)content.push(q,palette)
    content.push(input,status,actions)
    if(!persistent)content.push(make('p','hint warning','此浏览器可能无法保留批注。保存后请导出备份。'))
    show(editing?'编辑批注':anchored?'摘录批注':'写本页笔记',...content)
    input.focus({preventScroll:true})
  }
  function listView(page='',ids=null){
    editState=null
    setPicking(false)
    resetSelection()
    const main=make('div')
    if(reading()){
      const p=page||current()
      main.append(group(action('写第 '+p+' 页笔记',()=>editor(fresh(p)),'primary'),
        action('点选段落',()=>setPicking(true))))
      main.append(hint('长按或拖选文字后点底栏「写批注」。也可点选整段、公式或图表。'))
    }else if(!atPage('VI')){
      main.append(group(action('载入研读稿',()=>{box.close();byId('load').click()},'primary')))
      main.append(hint('载入研读稿后可定位、划线、写笔记。'))
    }else{
      main.append(hint('进入前言或正文，选中文字后点「写批注」。也可按页写笔记。'))
    }
    const bar=group(action('导入 / 导出',()=>backup()))
    if(page||ids)bar.append(action('查看全部',()=>listView()))
    main.append(bar)
    if(!persistent)main.append(make('p','hint warning',damaged?'已有的本地记录无法读取，未覆盖。新增笔记请先导出。':'当前仅能临时保存，关闭前请导出。'))
    else main.append(hint(localFile?'仅保存在此浏览器。本地文件换位置、重新下载或清理数据后可能无法找回，请定期导出。':'批注只保存在此浏览器。换设备前请先导出。'))
    const search=make('input')
    search.type='search'
    search.placeholder='搜索批注、摘录或页码'
    search.setAttribute('aria-label',search.placeholder)
    const results=make('div')
    if(notes.length)main.appendChild(search)
    main.appendChild(results)
    function draw(){
      const query=search.value.trim().toLowerCase()
      const shown=notes.filter(n=>(!page||n.page===page)&&(!ids||ids.includes(n.id))&&
        (!query||(n.page+' '+label(n.page)+' '+n.text+' '+quote(n)).toLowerCase().includes(query)))
        .sort((a,b)=>pages.indexOf(a.page)-pages.indexOf(b.page)||b.time-a.time)
      results.replaceChildren()
      if(!shown.length) results.appendChild(hint(query?'未找到匹配的批注。':'还没有批注。'))
      for(const n of shown){
        const item=make('div','paper-note')
        item.append(make('span','noteDate',new Date(n.time).toLocaleDateString('zh-CN')),
          action(label(n.page)+(n.parts.length?'':' · 整页笔记'),()=>jump(n),'noteLink'))
        if(n.parts.length)item.appendChild(excerpt(n))
        if(n.text)item.appendChild(make('p','noteText',n.text))
        item.append(group(action('定位',()=>jump(n)),action('编辑',()=>editor(n))))
        results.appendChild(item)
      }
    }
    search.oninput=draw
    const title=page?label(page)+'的批注':ids?'重叠批注':'全部批注'
    show(title+'　'+notes.filter(n=>(!page||n.page===page)&&(!ids||ids.includes(n.id))).length,main)
    openList=draw
    draw()
  }

  // Backups are plain data. Merging a second time must not duplicate entries.
  const fingerprint = n=>JSON.stringify([n.page,n.parts.map(p=>[p.key,p.start,p.quote]),n.text,n.color,n.time])
  function combined(incoming){
    const seen=new Set(notes.map(fingerprint)), ids=new Set(notes.map(n=>n.id))
    const result=[...notes]
    for(const n of incoming){
      if(seen.has(fingerprint(n)))continue
      const copy={...n}
      if(ids.has(n.id))copy.id=uid()
      result.push(copy)
      ids.add(copy.id);seen.add(fingerprint(copy))
    }
    return result
  }
  function backup(reason=''){
    editState=null
    openList=null
    const msg=make('p','hint')
    msg.setAttribute('role','status')
    const body=make('div')
    function info(text,warn=false){
      msg.textContent=text
      msg.classList.toggle('warning',warn)
    }
    if(reason)body.appendChild(make('p','warning',reason))
    body.append(make('strong','','共 '+notes.length+' 条批注'),
      hint('备份包含摘录、页码、颜色和笔记。文件留在你的设备上，请妥善保管。'))
    const download=action('导出 JSON',()=>{
      try{
        const url=URL.createObjectURL(new Blob([serialize(notes)],{type:'application/json'}))
        const a=make('a')
        a.href=url
        a.download='TAOCP-1-notes-'+new Date().toISOString().slice(0,10)+'.json'
        document.body.appendChild(a)
        a.click()
        a.remove()
        setTimeout(()=>URL.revokeObjectURL(url),30000)
        info('请在下载列表中确认文件。如果没有下载，改用「复制备份」。')
      }catch{info('此处不支持下载，请使用「复制备份」。',true)}
    },'primary')
    const raw=make('textarea')
    raw.rows=4
    raw.hidden=true
    raw.setAttribute('aria-label','批注备份内容')
    raw.spellcheck=false
    const importText=action('从文字导入',()=>restoreFile(raw.value))
    importText.hidden=true
    const copy=action('复制备份',async()=>{
      raw.hidden=false
      raw.value=serialize(notes)
      raw.readOnly=true
      raw.focus();raw.select()
      importText.hidden=true
      info('请复制选中的备份文字，粘贴到自己的备忘录中。')
      try{
        await navigator.clipboard.writeText(raw.value)
        info('已复制。请粘贴到自己的备忘录中保存。')
      }catch{ /* Long-press copy is available for local HTML without clipboard permission. */ }
    })
    download.disabled=copy.disabled=!notes.length
    body.append(group(download,copy))
    const file=make('input')
    file.type='file';file.accept='.json,.txt,application/json,text/plain'
    file.setAttribute('aria-label','选择批注备份文件')
    const work=make('div')
    function restoreFile(text){
      work.replaceChildren()
      try{
        const incoming=parse(text)
        const found=combined(incoming).length-notes.length
        if(!found){info('没有新的批注。已自动跳过重复记录。');return}
        info('将新增 '+found+' 条批注，现有记录会保留。')
        work.append(group(action('合并导入',()=>commit(combined(incoming),'已导入批注'),'primary'),
          action('取消',()=>backup())))
      }catch{info('无法读取。请选择本卷导出的完整批注备份。现有记录没有改变。',true)}
    }
    file.onchange=async()=>{
      const f=file.files[0]
      work.replaceChildren()
      if(!f)return
      if(f.size>maxBackup*4){info('文件过大，请检查是否选中了正确的备份。',true);return}
      try{restoreFile(await f.text())}
      catch{info('文件读取失败，请用「粘贴备份」导入。',true)}
      file.value=''
    }
    const paste=action('粘贴备份',()=>{
      raw.hidden=false
      raw.readOnly=false
      raw.value='';raw.placeholder='粘贴完整的 JSON 备份，再点「从文字导入」。'
      importText.hidden=false
      work.replaceChildren()
      raw.focus()
      info('')
    })
    raw.oninput=()=>{work.replaceChildren();info('')}
    body.append(make('hr'),make('strong','','导入备份'),hint('选择备份文件，或粘贴备份文字。只合并新记录。'),
      file,group(paste,action('返回批注',()=>listView())),raw,importText,msg,work)
    show('备份与恢复',body)
  }

  // Capture before a touch or mouse press on the toolbar collapses selection.
  let scheduled=false
  function remember(){
    if(box.open||picking)return
    const chosen=selection()
    if(!chosen){resetSelection();return}
    selectionCache=chosen
    dock.classList.add('selected')
    dock.textContent='写批注'
  }
  document.addEventListener('selectionchange',()=>{
    if(scheduled)return
    scheduled=true
    requestAnimationFrame(()=>{scheduled=false;remember()})
  })
  let pressed=null
  function capture(){
    const data=selection()||selectionCache
    if(data)pressed={data,at:Date.now()}
    else if(pressed && Date.now()-pressed.at>400) pressed=null
  }
  for(const b of [dock,launch]){
    b.addEventListener('pointerdown',capture)
    b.addEventListener('touchstart',capture,{passive:true})
    b.addEventListener('mousedown',e=>{if(selection()||selectionCache){capture();e.preventDefault()}})
    b.addEventListener('click',()=>{
      const data=selection()||(pressed&&Date.now()-pressed.at<2500?pressed.data:null)||selectionCache
      pressed=null
      if(data && reading())editor(data)
      else listView()
    })
  }
  articles.addEventListener('click',e=>{
    if(picking){
      e.preventDefault()
      e.stopImmediatePropagation()
      const block=entries.get(e.target.closest('[data-passage]')?.dataset.passage)
      const folio=e.target.closest('.folio')
      if(!block){
        if(folio)editor(fresh(folio.id.slice(1)))
        return
      }
      const text=tokens(block).text
      editor(fresh(block.page,[{key:block.key,start:0,quote:text}]))
      return
    }
    const mark=e.target.closest('[data-refs]')
    if(!mark || e.target.closest('a,button,input,select,textarea,label,form') || selection())return
    const ids=mark.getAttribute('data-refs').split(' ')
    const found=notes.filter(n=>ids.includes(n.id))
    if(!found.length)return
    e.preventDefault()
    if(found.length===1)editor(found[0])
    else listView('',ids)
  },true)
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&picking)setPicking(false)
  })
  // Android may resize only the visual viewport when the keyboard opens.
  const viewport=window.visualViewport
  function fitDialog(){
    if(!viewport)return
    if(box.open && viewport.height<window.innerHeight*.86){
      box.style.maxHeight=Math.max(120,viewport.height-20)+'px'
      box.style.marginTop=(viewport.offsetTop+10)+'px'
    }else{
      box.style.removeProperty('max-height')
      box.style.removeProperty('margin-top')
    }
  }
  viewport?.addEventListener('resize',fitDialog)
  viewport?.addEventListener('scroll',fitDialog)
  byId('stopPick').onclick=()=>setPicking(false)
  byId('exitNotes').onclick=dismiss
  box.addEventListener('cancel',e=>{e.preventDefault();dismiss()})
  box.addEventListener('close',()=>{if(!box.open){editState=null;openList=null;fitDialog()}})
  window.addEventListener('hashchange',()=>{
    setPicking(false);resetSelection();pressed=null
  })
  window.addEventListener('storage',e=>{
    if(e.key!==key || dirty || e.newValue==null)return
    try{
      notes=parse(e.newValue)
      paint()
      if(box.open && !editState && openList)openList()
    }catch{ /* Never overwrite unreadable data with a new blank store. */ damaged=true;persistent=false }
  })
  window.taocpNotes={mount}
  restore()
  mount()
})()
