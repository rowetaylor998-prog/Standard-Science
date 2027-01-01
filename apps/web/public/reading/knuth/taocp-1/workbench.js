// Small deterministic experiments for the local companion.
// Inputs are bounded integers. No network or browser storage is needed.
(() => {
  'use strict'
  const ink='#152e51', rust='#a73521', sage='#cee1db', grey='#929c9f', white='#fffefa', rose='#f4d6cc'
  const seq=n=>Array.from({length:n},(_,i)=>i)
  const line=(x,y,u,v,c=grey,w=1.6,dash='')=>'<line x1="'+x+'" y1="'+y+'" x2="'+u+'" y2="'+v+'" stroke="'+c+'" stroke-width="'+w+'" stroke-dasharray="'+dash+'"/>'
  const rect=(x,y,w,h,c=white,stroke='none')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'" stroke="'+stroke+'" rx="2"/>'
  const text=(x,y,s,sz=17,c=ink,align='middle')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+align+'" fill="'+c+'" font-size="'+sz+'">'+s+'</text>'
  const dot=(x,y,s,fill=white,stroke=ink,r=16)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1.5"/>'+text(x,y+5.8,s,17,fill===rust||fill===ink?white:ink)
  const plates={
    pascal(lab,ui){
      ui.listen(()=>{
        const n=ui.get('n')
        const row=reverse=>{
          const a=seq(n+1).map(i=>Number(i===0))
          for(let i=1;i<=n;i++)for(let j=0;j<i;j++){
            const k=reverse?i-j:j+1
            a[k]+=a[k-1]
          }
          return a
        }
        const correct=row(true),wrong=row(false)
        let g=''
        const w=342/(n+1)
        function show(values,y,label){
          g+=text(14,y-9,label,15,ink,'start')
          values.forEach((v,j)=>{
            const error=v!==correct[j]
            g+=rect(12+j*w,y,w-4,35,error?rose:sage)+text(10+(j+.5)*w,y+24,v,17,error?rust:ink)
          })
        }
        show(correct,30,'从右向左　保留旧值')
        show(wrong,105,'从左向右　提前覆盖')
        ui.svg(363,147,g,'从右向左得 '+correct.join('，')+'。从左向右得 '+wrong.join('，'))
        ui.out(n===1?'第一行相同。再向后走一行。':'正确行和为 '+(2**n)+'，从左向右更新得到 '+wrong.reduce((s,t)=>s+t,0)+'。从下标 2 起出现差异。')
      })
    },
    strings(lab,ui){
      ui.listen(()=>{
        const n=ui.get('n')
        const legal=seq(2**n).map(t=>t.toString(2).padStart(n,'0')).filter(t=>!t.includes('11'))
        let g='',y=0
        const totals=[]
        for(const last of ['0','1']){
          const set=legal.filter(t=>t.endsWith(last))
          totals.push(set.length)
          g+=text(12,y+19,'以 '+last+' 结尾　'+set.length+' 个',15,ink,'start')
          y+=31
          set.forEach((str,i)=>{
            const dx=14+(i%4)*88
            const dy=y+Math.floor(i/4)*21
            for(let k=0;k<n;k++)g+=rect(dx+k*11,dy,9,13,str[k]==='1'?(k===n-1?rust:ink):sage)
          })
          y+=Math.ceil(set.length/4)*21+5
        }
        const height=286
        ui.svg(368,height,'<g transform="translate(0 '+((height-y)/2)+')">'+g+'</g>','合法的串，'+legal.join('，'))
        ui.out('A('+n+') = A('+(n-1)+') + A('+(n-2)+') = '+totals.join(' + ')+' = '+legal.length+'。')
      })
    },
    bounds(lab,ui){
      ui.listen(()=>{
        const c=ui.get('c'),n0=c===7?null:Math.ceil(150/(c-7))
        const x=n=>42+n*1.86,y=t=>206-t*.093
        let g=''
        for(const t of [0,500,1000,1500,2000])g+=line(42,y(t),346,y(t),'#d5dad7',1)+text(36,y(t)+4,t,12,ink,'end')
        for(const n of [0,50,100,150])g+=text(x(n),224,n,13)
        g+=line(x(0),y(0),x(0),y(2040),ink,1)+line(x(0),y(0),x(165),y(0),ink,1)+text(350,224,'n',15)
        g+=line(x(0),y(150),x(160),y(1270),rust,2.3)+line(x(0),y(0),x(160),y(160*c),ink,2.3)
        g+=text(58,42,'7n + 150',16,rust,'start')+text(58,65,c+'n',16,ink,'start')
        if(n0){
          const a=x(n0),b=y(c*n0)
          g+=line(a,b,a,y(0),rust,1.4,'3 3')+dot(a,b,'',rust,rust,4)
          g+=text(243,42,'起点 n₀ = '+n0,15,rust,'end')
        }
        ui.svg(364,232,g,'实际步数 7n + 150 与上界 '+c+'n 的比较')
        ui.out(n0?'从 n = '+n0+' 起，7n + 150 ≤ '+c+'n。前一个整数 '+(n0-1)+' 仍不满足。':'任意 n 都相差 150 步。C = 7 时找不到起点。')
      })
    },
    machine(lab,ui){
      // Each entry is one instruction in the displayed ten-instruction example.
      const names=['ENT1 4','ENT2 0','LDA LIMIT,1','CMPA LIMIT','JL NEXT','INC2 1','DEC1 1','J1P SCAN','ST2 TOTAL','HLT']
      const values=[18,20,26,12]
      function states(limit){
        let pc=400,i=0,count=0,a=0,compare='—',j=0,total=0
        const trace=[]
        const add=(last,reason)=>trace.push({pc,i,count,a,compare,j,total,last,reason})
        add(null,'从 400 开始，先设定读数的个数。')
        while(pc!==null){
          const before=pc++
          let message=''
          switch(before){
            case 400:i=4;message='从四个读数的末项开始。';break
            case 401:count=0;message='清零已达标的计数。';break
            case 402:a=values[i-1];message='读取地址 '+(410+i)+'，A ← '+a+'。';break
            case 403:compare=a<limit?'小于':a>limit?'大于':'等于';message=a+' '+compare+' '+limit+'。';break
            case 404:
              if(compare==='小于'){j=pc;pc=406;message='跳过加一，J 保存 405。'}
              else message='不跳转，下一步增加计数。'
              break
            case 405:count++;message='累计 '+count+' 项达标。';break
            case 406:i--;message='还剩 '+i+' 项未检查。';break
            case 407:
              if(i>0){j=pc;pc=402;message='转回 402，J 保存 408。'}
              else message='读数已用完，前往 408。'
              break
            case 408:total=count;message='把计数写到单元 415。';break
            case 409:pc=null;message='已停机，共 '+total+' 项达标。';break
            default:throw Error('Invalid instruction address')
          }
          add(before,message)
        }
        return trace
      }
      let trace=[]
      function draw(changed){
        if(!trace.length||changed==='limit'){
          trace=states(ui.get('limit'))
          ui.control('step').setAttribute('max',String(trace.length-1))
          ui.set('step',0)
        }
        const t=ui.get('step'),s=trace[t],done=s.pc===null
        let g=''
        names.forEach((instruction,k)=>{
          const active=k+400===s.pc,y=k*22+21
          if(active)g+=rect(4,y-16,164,21,ink)
          g+=text(10,y,k+400,14,active?white:'#4b6061','start')+text(50,y,instruction,14,active?white:ink,'start')
        })
        g+=line(174,4,174,225,grey,1)
        const fields=[['下条指令',done?'停机':s.pc],['I1 · 待查',s.i],['I2 · 达标',s.count],['A · 读数',s.a],['比较指示',s.compare],['J · 返回',s.j],['输出 415',s.total]]
        fields.forEach(([label,v],k)=>{
          const y=26+k*30
          g+=rect(186,y-20,166,26,k===6?rose:sage)
          g+=text(194,y,label,14,ink,'start')+text(343,y,v,15,k===6?rust:ink,'end')
        })
        ui.svg(362,230,g,fields.map(([k,v])=>k+' '+v).join('，'))
        ui.out((s.last===null?'':s.last+'　')+s.reason)
        ui.control('prev').disabled=!t
        ui.control('next').disabled=done
        ui.control('end').disabled=done
      }
      const go=t=>{ui.set('step',Math.min(trace.length-1,Math.max(0,t)));draw()}
      ui.click('reset',()=>go(0))
      ui.click('prev',()=>go(ui.get('step')-1))
      ui.click('next',()=>go(ui.get('step')+1))
      ui.click('end',()=>go(trace.length-1))
      ui.listen(draw)
    },
    order(lab,ui){
      const nodes=['A','B','C','D'],xy={A:[54,57],B:[178,149],C:[178,57],D:[302,57]}
      let visited=[],loop=false
      function draw(){
        const edges=['AC','CD','BD',...(loop?['DA']:[])]
        let g=''
        for(const edge of edges){
          const [a,b]=edge,[x,y]=xy[a],[u,v]=xy[b],color=visited.includes(a)?'#c5cdcc':edge==='DA'?rust:ink
          if(edge==='DA'){
            g+=line(x,y-17,x,10,color)+line(x,10,u,10,color)+line(u,10,u,v-18,color)
            g+=line(u-5,v-27,u,v-17,color)+line(u+5,v-27,u,v-17,color)
          }else{
            const angle=Math.atan2(v-y,u-x),co=Math.cos(angle),si=Math.sin(angle)
            const ex=u-18*co,ey=v-18*si
            g+=line(x,y,ex,ey,color)
            for(const s of [-1,1])g+=line(ex,ey,ex-8*co+s*4*si,ey-8*si-s*4*co,color)
          }
        }
        const free=[]
        for(const n of nodes){
          const index=visited.indexOf(n),count=edges.filter(e=>e[1]===n&&!visited.includes(e[0])).length
          const [x,y]=xy[n],allowed=index<0&&count===0
          if(allowed)free.push(n)
          ui.control(n).disabled=!allowed
          g+=dot(x,y,n,index>=0?ink:allowed?sage:white)
          g+=text(x,y+37,index>=0?'第 '+(index+1)+' 步':'入度 '+count,14,allowed?rust:ink)
        }
        ui.control('loop').textContent=loop?'去边 D → A':'加边 D → A'
        ui.control('loop').setAttribute('aria-pressed',String(loop))
        ui.control('undo').disabled=!visited.length
        const result=visited.length===4?'全部完成。':free.length?'可选 '+free.join('、')+'。':'停在环 A → C → D → A。'
        ui.svg(356,196,g,'A 指向 C，C 和 B 指向 D。'+(loop?'D 又指回 A。':'')+result)
        ui.out((visited.length?visited.join(' → ')+'。':'')+result)
      }
      for(const n of nodes)ui.click(n,()=>{if(!ui.control(n).disabled){visited.push(n);draw()}})
      ui.click('undo',()=>{visited.pop();draw()})
      ui.click('reset',()=>{visited=[];draw()})
      ui.click('loop',()=>{loop=!loop;visited=[];draw()})
      draw()
    },
    reverse(lab,ui){
      const names=['A','B','C','∅']
      const px=i=>[94,186,278,345][i]
      function draw(){
        const t=ui.get('step'),links=[1,2,3]
        let head=0,rev=3,rest=null,description='初始链为 A → B → C。'
        for(let k=0;k<t;k++){
          if(k%3===0){
            rest=links[head]
            description='rest 保存 '+names[rest]+'，现在可以改写 '+names[head]+' 的后继。'
          }else if(k%3===1){
            links[head]=rev
            description=names[head]+' 的后继改为 '+names[rev]+'。余下部分仍由 rest 保留。'
          }else{
            rev=head;head=rest;rest=null
            description=head===3?'翻转完成，从 rev 读到 C → B → A。':'移动入口。下一轮处理 '+names[head]+'。'
          }
        }
        let g=''
        for(let j=0;j<3;j++){
          const dest=links[j],a=px(j),b=dest===3&&j===0?24:px(dest)
          const d=Math.sign(b-a),color=d===1?ink:rust,end=b-19*d
          g+=line(a,47,end,47,color,2)+line(end-8*d,42,end,47,color,2)+line(end-8*d,52,end,47,color,2)
        }
        for(let j=0;j<3;j++)g+=dot(px(j),47,names[j],j===head?rust:j===rev?sage:white)
        g+=text(24,53,'∅',17)+text(px(3),53,'∅',17)
        const data=[['rev',names[rev]],['head',names[head]],['rest',rest===null?'—':names[rest]]]
        data.forEach(([label,value],i)=>{
          g+=rect(10+119*i,94,107,38,i===1?rose:sage)+text(63+119*i,119,label+' = '+value,16)
        })
        ui.svg(365,145,g,data.map(v=>v.join(' ')).join('，')+'。'+description)
        ui.out(description)
        ui.control('prev').disabled=!t
        ui.control('next').disabled=t===9
      }
      const go=t=>{ui.set('step',Math.max(0,Math.min(t,9)));draw()}
      ui.click('first',()=>go(0))
      ui.click('prev',()=>go(ui.get('step')-1))
      ui.click('next',()=>go(ui.get('step')+1))
      ui.listen(draw)
    },
    paths(lab,ui){
      const off=new Set(), grid=document.createElement('div')
      grid.className='pathgrid'
      ui.stage.appendChild(grid)
      const buttons=[]
      for(let y=2;y>=0;y--)for(let x=0;x<5;x++){
        const b=document.createElement('button'), i=5*y+x
        b.type='button'
        b.disabled=i===0||i===14
        b.onclick=()=>{off.has(i)?off.delete(i):off.add(i);draw()}
        grid.appendChild(b)
        buttons[i]=b
      }
      function draw(){
        const ways=[]
        buttons.forEach((b,i)=>{
          const x=i%5,y=Math.floor(i/5)
          ways[i]=off.has(i)?0:i===0?1:(x?ways[i-1]:0)+(y?ways[i-5]:0)
          b.textContent=off.has(i)?'×':String(ways[i])
          const title='('+x+', '+y+')'+(off.has(i)?' 已封闭':' 可达路径 '+ways[i]+' 条')
          b.title=title
          b.setAttribute('aria-label',title)
          if(!b.disabled)b.setAttribute('aria-pressed',String(off.has(i)))
        })
        ui.out('封闭 '+off.size+' 处，剩 '+ways[14]+' 条路径，减少了 '+(15-ways[14])+' 条。')
      }
      ui.click('clear',()=>{off.clear();draw()})
      ui.click('close',()=>{off.clear();off.add(7);draw()})
      draw()
    },
    records(lab,ui){
      ui.listen(()=>{
        const n=ui.get('n')
        // Inserting the lightest item first creates a new record. There
        // are i-1 other insertion positions, all preserving the count.
        let counts=[1],den=1,h=0
        for(let i=1;i<=n;i++){
          counts=seq(i+1).map(j=>(counts[j-1]||0)+(i-1)*(counts[j]||0))
          den*=i;h+=1/i
        }
        const w=342/n,max=Math.max(...counts)
        let g=line(10,152,362,152)
        for(let k=1;k<=n;k++){
          const x=12+(k-.5)*w,ht=115*counts[k]/max,bw=Math.min(58,w*.77)
          g+=rect(x-bw/2,152-Math.max(1,ht),bw,Math.max(1,ht),counts[k]===max?rust:'#769493')
          g+=text(x,145-ht,counts[k],n>=8?11.5:14)+text(x,174,k,15)
        }
        g+=text(183,198,'刷新纪录的次数（含第一件）',14)
        ui.svg(372,205,g,'记录次数 1 至 '+n+' 的排列数依次为 '+counts.slice(1).join('，'))
        ui.out('共 '+den+' 种排列，平均更新 '+Number(h.toFixed(4))+' 次。')
      })
    },
    mix(lab,ui){
      const source=[2,4,6,8,1]
      ui.listen(changed=>{
        let l=ui.get('l'),r=ui.get('r')
        if(l>r){
          if(changed==='l'){r=l;ui.set('r',r)}
          else {l=r;ui.set('l',l)}
        }
        const bytes=source.slice(Math.max(0,l-1),r)
        const word=[l===0?'−':'+',...Array(5-bytes.length).fill(0),...bytes]
        let g=text(188,22,'LDA  600,3('+l+':'+r+')      F = 8 × '+l+' + '+r+' = '+(8*l+r),16)
        for(let i=0;i<=5;i++){
          const x=78+i*52
          g+=text(x,50,i||'符号',14)
          const cell=(y,number,active)=>rect(x-23,y,46,33,active?sage:white,active?ink:grey)+text(x,y+23,number,20,active?rust:ink)
          g+=cell(58,i===0?'−':source[i-1],l<=i&&i<=r)
          g+=cell(140,word[i],i===0?l===0:i>5-bytes.length)
          if(l<=i&&i<=r)g+=line(x,92,i?x+(5-r)*52:x,139,rust,1.6)
        }
        g+=text(24,80,'609',16)+text(24,163,'A',18)
        ui.svg(374,182,g,'选择字段 '+l+' 到 '+r+'，A 的值为 '+word.join(' '))
        ui.out('A ← '+word[0]+'['+word.slice(1).join(', ')+']。'+(l===0?'取出原符号。':'符号未选中，置为正。'))
      })
    },
    cycles(lab,ui){
      const cycles=[[1,2],[3,5,4],[6]],xy={1:[46,52],2:[106,52],3:[215,24],5:[258,87],4:[172,87],6:[330,52]}
      ui.listen(()=>{
        const step=ui.get('steps'),image=[],at=[]
        let g=''
        for(const cyc of cycles)for(const [i,k] of cyc.entries()){
          const len=cyc.length,to=cyc[(i+step)%len]
          image[k]=to;at[to]=k
          if(len>1)g+=line(...xy[k],...xy[cyc[(i+1)%len]],grey,2)
        }
        for(let k=1;k<=6;k++){
          const [x,y]=xy[k]
          g+=dot(x,y,at[k],at[k]===k?sage:rose)
          g+=text(x,y+35,'位 '+k,13)
        }
        ui.svg(372,130,g,'各座位上的人依次是 '+at.slice(1).join('，'))
        ui.out('1 到 6 号依次到达座位 '+image.slice(1).join('、')+'。'+(step%6===0?'全部归位。':''))
      })
    },
    queue(lab,ui){
      let h,queue,next
      function draw(){
        const slots=Array(5).fill(''),n=queue.length,end=(h+n)%5
        queue.forEach((a,i)=>slots[(h+i)%5]=a)
        let g=''
        for(let i=0;i<5;i++){
          const x=40+i*72
          g+=text(x,18,i,16)+rect(x-32,28,64,47,slots[i]?sage:white,i===h?rust:grey)
          g+=text(x,59,slots[i]||'·',22)
          if(i===h)g+=text(x,96,'队首',14,rust)
          if(i===end&&n<5)g+=text(x,116,'写入',14)
        }
        ui.svg(369,124,g,'五个槽位依次为 '+slots.map(s=>s||'空').join('，'))
        ui.out('h = '+h+'，n = '+n+'。'+(n?'从队首读出 '+queue.join(' → ')+(n===5?'（已满）':''):'队列已空。'))
        ui.control('put').disabled=n===5
        ui.control('take').disabled=n===0
      }
      function reset(){h=4;queue=['A','B','C'];next=3;draw()}
      ui.click('take',()=>{if(queue.length){queue.shift();h=(h+1)%5;draw()}})
      ui.click('put',()=>{if(queue.length<5){queue.push(String.fromCharCode(65+next%26)+(next>=26?Math.floor(next/26):''));next++;draw()}})
      ui.click('reset',reset)
      reset()
    },
    walk(lab,ui){
      const tree={8:[3,12],3:[null,5],12:[10,15],10:[9,null]}
      const xy={8:[159,22],3:[68,76],12:[255,76],5:[113,130],10:[207,130],15:[308,130],9:[164,184]}
      let order='pre'
      function draw(){
        const step=ui.get('step'),path=[]
        let g=''
        function visit(k){
          if(k==null)return
          const [l,r]=tree[k]||[]
          for(const child of [l,r])if(child!=null)g+=line(...xy[k],...xy[child],grey,2)
          if(order==='pre')path.push(k)
          visit(l)
          if(order==='in')path.push(k)
          visit(r)
          if(order==='post')path.push(k)
        }
        visit(8)
        path.forEach((k,i)=>{
          const [x,y]=xy[k]
          g+=dot(x,y,k,i===step-1?rust:i<step?sage:white)
          if(i<step)g+=text(x+(k===3?-24:24),y+7,i+1,14,rust)
        })
        ui.svg(368,207,g,'二叉树，当前已记录 '+step+' 个结点')
        ui.out(step?path.slice(0,step).join(' → ')+(step===7?'　完成。':''):'尚未记录。')
      }
      ui.choices(['pre','in','post'],order,v=>{order=v;draw()})
      ui.listen(draw)
    },
    siblings(lab,ui){
      const children={A:'BCD',B:'EF',D:'G'},parent={},right={},nodes='ABCDEFG'
      for(const [p,s] of Object.entries(children))for(let i=0;i<s.length;i++){
        parent[s[i]]=p
        if(i<s.length-1)right[s[i]]=s[i+1]
      }
      const coords={
        ordinary:{A:[180,22],B:[88,95],C:[180,95],D:[290,95],E:[42,167],F:[134,167],G:[290,167]},
        binary:{A:[162,22],B:[111,74],C:[183,124],D:[255,174],E:[52,124],F:[123,174],G:[200,224]}
      }
      let mode='ordinary'
      function draw(){
        const k=nodes[ui.get('node')-1],xy=coords[mode],binary=mode==='binary'
        let g=''
        for(const n of nodes){
          if(binary){
            if(children[n])g+=line(...xy[n],...xy[children[n][0]],ink,2)
            if(right[n])g+=line(...xy[n],...xy[right[n]],rust,2,'5 3')
          }else if(parent[n])g+=line(...xy[parent[n]],...xy[n],ink,1.6)
        }
        for(const n of nodes)g+=dot(...xy[n],n,k===n?rust:(children[k]||'').includes(n)?sage:white)
        if(binary)g+=text(245,32,'实线　首个孩子',14,ink,'start')+text(245,54,'虚线　右兄弟',14,rust,'start')
        ui.svg(365,250,g,'当前选中 '+k+(binary?'，二叉表示':'，原树'))
        ui.out(k+' 在原树中'+(parent[k]?'的双亲是 '+parent[k]:'是根')+'，'+(children[k]?'孩子为 '+children[k].split('').join('、'):'没有孩子')+'，'+(right[k]?'右兄弟为 '+right[k]:'没有右兄弟')+'。')
      }
      ui.choices(['ordinary','binary'],mode,v=>{mode=v;draw()})
      ui.listen(draw)
    },
    huffman(lab,ui){
      ui.listen(()=>{
        const step=ui.get('step'),forest=[1,4,6,10,16].map(w=>({w,level:0})),cost=[]
        for(let i=0;i<step;i++){
          const [l,r]=forest.splice(0,2)
          const w=l.w+r.w
          cost.push(w)
          forest.push({l,r,w,level:i+1})
          forest.sort((a,b)=>a.w-b.w)
        }
        let g='',col=0
        function layout(t){
          const y=224-50*t.level
          let x
          if(!t.level)x=39+72*col++
          else {
            const a=layout(t.l),b=layout(t.r)
            x=(a[0]+b[0])/2
            g+=line(x,y,...a,ink)+line(x,y,...b,ink)
          }
          t.x=x;t.y=y
          return [x,y]
        }
        function label(t){
          if(t.level){label(t.l);label(t.r)}
          g+=dot(t.x,t.y,t.w,t.level===step&&step?rust:t.level?sage:white)
        }
        for(const root of forest)layout(root)
        for(const root of forest)label(root)
        const total=cost.reduce((a,b)=>a+b,0)
        const weights=forest.map(t=>t.w).join('、')
        ui.svg(366,249,g,'待选权重 '+weights)
        ui.out('待选 '+weights+'。累计费用 '+(step>1?cost.join(' + ')+' = ':'')+total+(step===4?'，平均 2 次。':'。'))
      })
    },
    reach(lab,ui){
      const edges={A:'BC',B:'D',C:'D',D:'',E:'F',F:'E'}
      const xy={A:[100,23],B:[40,91],C:[160,91],D:[100,159],E:[276,55],F:[276,137]}
      let mode='single'
      function draw(){
        const depth=ui.get('depth'),hits=new Set(mode==='single'?'A':'AE')
        for(let t=0;t<depth;t++)for(const a of [...hits])for(const b of edges[a])hits.add(b)
        let g=''
        for(const a in edges)for(const b of edges[a]){
          const [x,y]=xy[a],[u,v]=xy[b],angle=Math.atan2(v-y,u-x)
          const c=Math.cos(angle),s=Math.sin(angle),offset=a==='E'||a==='F'?6:0
          const ox=x-offset*s,oy=y+offset*c,ex=u-18*c-offset*s,ey=v-18*s+offset*c
          const color=hits.has(a)&&hits.has(b)?ink:grey
          g+=line(ox,oy,ex,ey,color,1.8)
          for(const j of [-1,1])g+=line(ex,ey,ex-7*c+j*4*s,ey-7*s-j*4*c,color,1.8)
        }
        const missed=[]
        for(const n in edges){
          const root=n==='A'||(mode==='both'&&n==='E')
          g+=dot(...xy[n],n,root?rust:hits.has(n)?sage:white)
          if(!hits.has(n))missed.push(n)
        }
        ui.svg(355,185,g,'已标记 '+[...hits].join('、'))
        ui.out('已标记 '+hits.size+' 个对象。'+(missed.length?(depth===2?'可回收 ':'暂未标记 ')+missed.join('、')+'。':'所有对象均可达。'))
      }
      ui.choices(['single','both'],mode,v=>{mode=v;draw()})
      ui.listen(draw)
    },
    memory(lab,ui){
      ui.listen(()=>{
        let g=''
        function allocate(best,y){
          const free=[20,12],start=[0,0],width=10.2,base=[9,231],ask=[ui.get('first'),ui.get('second')]
          const name=best?'最佳适配':'首次适配'
          let success=true
          for(const [i,len] of ask.entries()){
            const candidates=[0,1].filter(j=>free[j]>=len)
            if(best)candidates.sort((a,b)=>free[a]-free[b])
            if(!candidates.length){success=false;break}
            const j=candidates[0]
            for(let k=0;k<len;k++)g+=rect(base[j]+width*(start[j]+k),y,9.5,25,i?rust:ink)
            start[j]+=len
            free[j]-=len
          }
          for(let j=0;j<2;j++)for(let k=0;k<free[j];k++)g+=rect(base[j]+width*(start[j]+k),y,9.5,25,sage)
          g+=line(221,y-2,221,y+27,grey,2,'4 3')
          g+=text(9,y-10,name,16,ink,'start')+text(352,y-10,'余 '+free.join(' 和 ')+' 格',15,ink,'end')
          return success?'成功':'失败'
        }
        const a=allocate(false,31),b=allocate(true,101)
        ;[[ink,'首笔'],[rust,'次笔'],[sage,'空闲']].forEach(([color,label],i)=>{
          g+=rect(55+i*94,147,17,13,color)+text(79+i*94,159,label,15,ink,'start')
        })
        ui.svg(366,171,g,'上方首次适配，下方最佳适配。两块起始容量为 20 格和 12 格。')
        ui.out('第二笔申请，首次适配'+a+'，最佳适配'+b+'。')
      })
    }
  }

  function controls(lab){
    const stage=lab.querySelector('.stage'),output=lab.querySelector('output')
    const control=key=>lab.querySelector('[name="'+key+'"]')
    const value=key=>lab.querySelector('[data-value="'+key+'"]')
    const get=key=>{
      const el=control(key)
      return Math.max(+el.getAttribute('min'),Math.min(+el.getAttribute('max'),Math.round(+el.value)||0))
    }
    const set=(key,n)=>{control(key).value=String(n);value(key).textContent=String(n)}
    const click=(key,fn)=>{control(key).onclick=fn}
    const choices=(names,start,change)=>{
      const select=key=>names.forEach(n=>control(n).setAttribute('aria-pressed',String(n===key)))
      select(start)
      for(const n of names)click(n,()=>{select(n);change(n)})
    }
    function listen(fn){
      for(const el of lab.querySelectorAll('input')){
        const name=el.getAttribute('name')
        el.oninput=()=>{set(name,get(name));fn(name)}
      }
      fn()
    }
    function svg(w,h,shapes,description){
      stage.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" role="img" viewBox="0 0 '+w+' '+h+'">'+shapes+'</svg>'
      stage.firstElementChild.setAttribute('aria-label',description)
    }
    return {stage,control,get,set,click,listen,choices,svg,out:msg=>{output.textContent=msg}}
  }
  function directory(figures){
    const nav=document.getElementById('guide-tools')
    if(!nav||!document.getElementById('preface'))return
    nav.replaceChildren()
    const demos=[['#p4','4','辗转相除'],['#p10','10','奇数和与正方形']]
    for(const f of figures)demos.push(['#'+f.id,f.dataset.page,f.dataset.label])
    const practice=[]
    const already=new Set()
    for(const a of document.querySelectorAll('#chapters .pairlink a')){
      const href=a.getAttribute('href'),p=Number(href.slice(2))
      if(p<436||p>=588||already.has(p))continue
      already.add(p)
      practice.push([href,p,a.textContent.split('　›')[0]])
    }
    practice.sort((a,b)=>a[1]-b[1])
    for(const [name,items] of [['交互演算',demos],['配套练习',practice]]){
      if(!items.length)continue
      const box=document.createElement('details'),title=document.createElement('summary'),links=document.createElement('div')
      title.textContent=name+'（'+items.length+'）'
      box.appendChild(title)
      for(const [href,page,title] of items){
        const a=document.createElement('a'),n=document.createElement('small')
        a.href=href;n.textContent=page
        a.append(n,'　'+title)
        links.appendChild(a)
      }
      box.appendChild(links)
      nav.appendChild(box)
    }
    nav.hidden=false
  }
  window.mountExperiments=()=>{
    const figures=document.querySelectorAll('#chapters figure[data-lab]')
    for(const lab of figures){
      if(lab.dataset.ready)continue
      const init=plates[lab.dataset.lab]
      if(init){init(lab,controls(lab));lab.dataset.ready='1'}
    }
    directory(figures)
  }
  window.mountExperiments()
})()
