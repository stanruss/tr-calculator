(() => {
  'use strict';
  const ids=['sideA','sideB','sideC','angleA','angleB','angleC'];
  const inputs=ids.map(id=>document.getElementById(id));
  const canvas=document.getElementById('triangleCanvas'), ctx=canvas.getContext('2d');
  const message=document.getElementById('message'), results=document.getElementById('results');
  const isAndroidApp=window.Capacitor?.getPlatform?.()==='android';
  const isElectron=/Electron/i.test(navigator.userAgent);
  const unitsEnabled=isAndroidApp||!isElectron;
  document.body.classList.toggle('android-app',isAndroidApp);
  document.body.classList.toggle('units-enabled',unitsEnabled);
  const unitLabels={mm:'мм',cm:'см',dm:'дм',m:'м',km:'км'};
  const unitToMeters={mm:.001,cm:.01,dm:.1,m:1,km:1000};
  let mode='any', current=null, alternativeIndex=0, unit='cm';
  const read=()=>({a:inputs[0].value,b:inputs[1].value,c:inputs[2].value,A:inputs[3].value,B:inputs[4].value,C:inputs[5].value});
  const parse=v=>{const n=Number(v.replace(',','.'));return v.trim()&&Number.isFinite(n)&&n>0?n:null};
  const fmt=(n,d=3)=>{
    const abs=Math.abs(n);
    const digits=abs>0&&abs<10**-d?Math.min(12,Math.max(d,Math.ceil(-Math.log10(abs))+3)):d;
    return Number(n.toFixed(digits)).toLocaleString('ru-RU',{maximumFractionDigits:digits});
  };

  document.querySelectorAll('.mode').forEach(btn=>btn.addEventListener('click',()=>{
    mode=btn.dataset.mode; document.querySelectorAll('.mode').forEach(x=>x.classList.toggle('active',x===btn));
    const c=inputs[5]; c.disabled=mode==='right'; c.value=mode==='right'?'90':(c.value==='90'?'':c.value); c.parentElement.style.opacity=c.disabled?'.65':'1';
    document.getElementById('modeHint').textContent=mode==='right'?'Угол C = 90°. Достаточно двух сторон или одной стороны и одного острого угла.':'Минимум: 3 значения, среди них хотя бы одна сторона.';
    current=null; preview(); clearOutput();
  }));
  inputs.forEach(el=>{ el.addEventListener('input',()=>{el.classList.remove('invalid');current=null;preview();}); el.addEventListener('keydown',e=>e.key==='Enter'&&solve()); });
  document.getElementById('solveBtn').addEventListener('click',solve);
  document.getElementById('clearBtn').addEventListener('click',()=>{inputs.forEach((x,i)=>{if(!(mode==='right'&&i===5))x.value='';x.classList.remove('invalid')});current=null;clearOutput();preview();});
  document.getElementById('unitSelect').addEventListener('change',e=>{
    const nextUnit=e.target.value;
    const conversion=unitToMeters[unit]/unitToMeters[nextUnit];
    const shouldRecalculate=current!==null;
    inputs.slice(0,3).forEach(input=>{
      const value=Number(input.value.trim().replace(',','.'));
      if(input.value.trim()&&Number.isFinite(value)) input.value=formatInputNumber(value*conversion);
    });
    unit=nextUnit; updateUnitLabels(); current=null;
    if(shouldRecalculate) solve(); else preview();
  });
  window.addEventListener('resize',()=>draw(activeSolution()));

  function solve(){
    inputs.forEach(x=>x.classList.remove('invalid'));
    current=TriangleSolver.solveTriangle(read(),mode==='right'); alternativeIndex=0;
    if(!current.ok){ showMessage(current.message,current.type==='error'); markObviousInvalid(); draw(null); return; }
    renderResult(); draw(activeSolution());
  }
  function activeSolution(){return current?.ok?(alternativeIndex===0?current:current.alternatives[alternativeIndex-1]):null;}
  function renderResult(){
    const r=activeSolution(); message.classList.add('hidden'); results.classList.remove('hidden');
    const sideNames=['a','b','c'], angleNames=['A','B','C'];
    const u=currentUnit();
    let html='<div class="result-grid">'+r.sides.map((v,i)=>`<div class="result-item"><small>Сторона ${sideNames[i]}</small><strong>${fmt(v)} <em>${u}</em></strong></div>`).join('')+'</div>';
    html+='<div class="result-grid" style="margin-top:8px">'+r.angles.map((v,i)=>`<div class="result-item"><small>Угол ${angleNames[i]}</small><strong>${fmt(v)}<em>°</em></strong></div>`).join('')+'</div>';
    html+=`<div class="summary-grid"><div class="summary"><span>Периметр</span><b>${fmt(r.perimeter)} ${u}</b></div><div class="summary"><span>Площадь</span><b>${fmt(r.area)} ${u}²</b></div></div>`;
    if(current.ambiguous){html+=`<div class="method"><b>Возможны два треугольника.</b> <button id="altBtn" class="mode" style="float:right;background:#e2f3f1;color:#0b6e69;padding:5px 10px">Показать ${alternativeIndex?'первый':'второй'}</button><br>${r.method}</div>`;}else html+=`<div class="method">Метод: ${r.method}${r.right?' · прямоугольный треугольник':''}</div>`;
    results.innerHTML=html; document.getElementById('diagramCaption').textContent='Треугольник построен по рассчитанным пропорциям';
    document.getElementById('altBtn')?.addEventListener('click',()=>{alternativeIndex=alternativeIndex?0:1;renderResult();draw(activeSolution());});
  }
  function clearOutput(){results.classList.add('hidden');message.classList.remove('hidden','error');message.innerHTML='<div class="empty-icon">∠</div><p>Введите известные стороны и углы, затем нажмите «Рассчитать».</p>';document.getElementById('diagramCaption').textContent='Предварительный вид';}
  function showMessage(text,isError){results.classList.add('hidden');message.className='empty-state error';message.innerHTML=`<div class="empty-icon">${isError?'!':'?'}</div><p>${escapeHtml(text)}</p>`;}
  function markObviousInvalid(){inputs.forEach((x,i)=>{const n=parse(x.value);if(x.value.trim()&&(n===null||(i>2&&n>=180)))x.classList.add('invalid')});}
  function preview(){const v=read(), sides=[v.a,v.b,v.c].map(x=>parse(x));let shape=null;if(sides.every(Boolean)){const tmp=TriangleSolver.solveTriangle(v,mode==='right');if(tmp.ok)shape=tmp;}draw(shape);}
  function draw(r){
    const dpr=Math.min(devicePixelRatio||1,2), rect=canvas.getBoundingClientRect(); canvas.width=Math.round(rect.width*dpr);canvas.height=Math.round(rect.height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);const w=rect.width,h=rect.height;ctx.clearRect(0,0,w,h);
    let pts;
    if(r){ const [a,b,c]=r.sides; const x=(a*a+b*b-c*c)/(2*b), y=Math.sqrt(Math.max(0,a*a-x*x)); const raw=[[0,0],[b,0],[x,-y]]; const minX=Math.min(...raw.map(p=>p[0])),maxX=Math.max(...raw.map(p=>p[0])),minY=Math.min(...raw.map(p=>p[1])),maxY=Math.max(...raw.map(p=>p[1]));const scale=Math.min((w-115)/(maxX-minX||1),(h-90)/(maxY-minY||1));pts=raw.map(([px,py])=>[57+(px-minX)*scale,55+(py-minY)*scale]);
    } else pts=mode==='right'?[[w*.2,h*.78],[w*.8,h*.78],[w*.2,h*.2]]:[[w*.17,h*.78],[w*.83,h*.78],[w*.55,h*.19]];
    ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();ctx.moveTo(...pts[0]);ctx.lineTo(...pts[1]);ctx.lineTo(...pts[2]);ctx.closePath();ctx.fillStyle='#dff3f155';ctx.fill();ctx.strokeStyle='#11867e';ctx.lineWidth=3;ctx.stroke();
    if(r&&r.right){const ri=r.angles.findIndex(x=>Math.abs(x-90)<.001);drawRightMark(pts,[1,2,0][ri]);}
    else if(!r&&mode==='right') drawRightMark(pts,0);
    const vert=['C','A','B'];const side=['b','c','a'],sideIndex=[1,2,0];
    for(let i=0;i<3;i++){const p=pts[i],centroid=[(pts[0][0]+pts[1][0]+pts[2][0])/3,(pts[0][1]+pts[1][1]+pts[2][1])/3];let vx=p[0]-centroid[0],vy=p[1]-centroid[1],len=Math.hypot(vx,vy)||1;ctx.fillStyle='#183d4d';ctx.font='700 13px Segoe UI';ctx.textAlign='center';ctx.fillText(vert[i],p[0]+vx/len*20,p[1]+vy/len*18+4);}
    const pairs=[[0,1],[1,2],[2,0]];for(let i=0;i<3;i++){const [j,k]=pairs[i],mx=(pts[j][0]+pts[k][0])/2,my=(pts[j][1]+pts[k][1])/2;const cent=[(pts[0][0]+pts[1][0]+pts[2][0])/3,(pts[0][1]+pts[1][1]+pts[2][1])/3];let vx=mx-cent[0],vy=my-cent[1],len=Math.hypot(vx,vy)||1;let label=side[i];let known=false;const si=sideIndex[i];if(r){label+=` = ${fmt(r.sides[si])}${unitsEnabled?' '+currentUnit():''}`;known=r.givenSides[si];}ctx.font='600 12px Segoe UI';const tw=ctx.measureText(label).width;const x=mx+vx/len*19,y=my+vy/len*17;ctx.fillStyle='#ffffffdd';ctx.fillRect(x-tw/2-4,y-12,tw+8,17);ctx.fillStyle=known?'#0b6e69':'#2a7fdb';ctx.textAlign='center';ctx.fillText(label,x,y);}
    if(r){const map=[1,2,0];for(let i=0;i<3;i++){const p=pts[map[i]],cent=[(pts[0][0]+pts[1][0]+pts[2][0])/3,(pts[0][1]+pts[1][1]+pts[2][1])/3];let vx=cent[0]-p[0],vy=cent[1]-p[1],len=Math.hypot(vx,vy)||1;ctx.fillStyle=r.givenAngles[i]?'#0b6e69':'#2a7fdb';ctx.font='600 11px Segoe UI';ctx.fillText(`${['A','B','C'][i]} ${fmt(r.angles[i],1)}°`,p[0]+vx/len*38,p[1]+vy/len*35);}}
    else if(mode==='right'){const p=pts[0],cent=[(pts[0][0]+pts[1][0]+pts[2][0])/3,(pts[0][1]+pts[1][1]+pts[2][1])/3],vx=cent[0]-p[0],vy=cent[1]-p[1],len=Math.hypot(vx,vy)||1;ctx.fillStyle='#0b6e69';ctx.font='600 11px Segoe UI';ctx.fillText('C 90°',p[0]+vx/len*42,p[1]+vy/len*38);}
  }
  function drawRightMark(p,i){const v=p[i],p1=p[(i+1)%3],p2=p[(i+2)%3],unit=q=>{const l=Math.hypot(q[0]-v[0],q[1]-v[1]);return[(q[0]-v[0])/l,(q[1]-v[1])/l]},u=unit(p1),z=unit(p2),d=14;ctx.beginPath();ctx.moveTo(v[0]+u[0]*d,v[1]+u[1]*d);ctx.lineTo(v[0]+(u[0]+z[0])*d,v[1]+(u[1]+z[1])*d);ctx.lineTo(v[0]+z[0]*d,v[1]+z[1]*d);ctx.strokeStyle='#0b6e69';ctx.lineWidth=1.5;ctx.stroke();}
  function currentUnit(){return unitsEnabled?unitLabels[unit]:'см';}
  function updateUnitLabels(){document.querySelectorAll('.length-unit').forEach(el=>el.textContent=currentUnit());}
  function formatInputNumber(value){return value.toLocaleString('ru-RU',{useGrouping:false,maximumSignificantDigits:12,maximumFractionDigits:12});}
  function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  updateUnitLabels(); clearOutput(); preview();
})();
