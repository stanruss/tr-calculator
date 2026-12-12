(function (root) {
  'use strict';
  const EPS = 1e-7;
  const rad = d => d * Math.PI / 180;
  const deg = r => r * 180 / Math.PI;
  const clamp = x => Math.max(-1, Math.min(1, x));
  const close = (a,b,t=1e-4) => Math.abs(a-b) <= t * Math.max(1,Math.abs(a),Math.abs(b));

  function solveTriangle(input, rightMode=false) {
    const raw=[input.a,input.b,input.c,input.A,input.B,input.C];
    if(raw.some(v=>v!==null&&v!==undefined&&String(v).trim()!==''&&!Number.isFinite(Number(String(v).replace(',','.'))))) return fail('Используйте только числа. Десятичный разделитель — запятая или точка.');
    const s = [input.a, input.b, input.c].map(v => valid(v));
    const A = [input.A, input.B, input.C].map(v => valid(v));
    if (rightMode) A[2] = 90;
    const givenS = s.map(Number.isFinite), givenA = A.map(Number.isFinite);
    const expectedAngles = [...A];
    for (let i=0;i<3;i++) {
      if (givenS[i] && s[i] <= 0) return fail('Длины сторон должны быть больше нуля.');
      if (givenA[i] && (A[i] <= 0 || A[i] >= 180)) return fail('Каждый угол должен быть больше 0° и меньше 180°.');
    }
    const sideCount=givenS.filter(Boolean).length, angleCount=givenA.filter(Boolean).length;
    if (!sideCount) return missing('нужна хотя бы одна известная сторона');
    if (sideCount + angleCount < 3) {
      const n = 3 - sideCount - angleCount;
      return missing(`нужно ещё ${n} ${word(n,'независимое значение','независимых значения','независимых значений')} (сторону или угол)`);
    }
    // Three sides determine the triangle completely. In right-angle mode they
    // must first be checked rather than being forced to fit C = 90°.
    if (sideCount===3) {
      if (s[0]+s[1]<=s[2]+EPS || s[0]+s[2]<=s[1]+EPS || s[1]+s[2]<=s[0]+EPS) return fail('Нарушено неравенство треугольника: сумма двух сторон должна быть больше третьей.');
      const solvedAngles=[];
      solvedAngles[0]=deg(Math.acos(clamp((s[1]**2+s[2]**2-s[0]**2)/(2*s[1]*s[2]))));
      solvedAngles[1]=deg(Math.acos(clamp((s[0]**2+s[2]**2-s[1]**2)/(2*s[0]*s[2]))));
      solvedAngles[2]=180-solvedAngles[0]-solvedAngles[1];
      if (rightMode && !close(solvedAngles[2],90,2e-4)) return fail(`Нет подходящих данных для прямоугольного треугольника: по введённым сторонам угол C = ${formatAngle(solvedAngles[2])}°, а требуется 90°.`);
      if (givenA.some((g,i)=>g&&!close(solvedAngles[i],expectedAngles[i],2e-4))) return fail('Введённые углы не соответствуют указанным сторонам.');
      return finish(s,solvedAngles,givenS,givenA,rightMode?'Теорема Пифагора и теорема косинусов':'Теорема косинусов (по трём сторонам)');
    }
    if (angleCount >= 2) {
      const sumKnown=A.reduce((x,v)=>x+(Number.isFinite(v)?v:0),0);
      if (angleCount===3 && !close(sumKnown,180,1e-5)) return fail('Сумма углов треугольника должна быть равна 180°.');
      if (angleCount===2) { const i=A.findIndex(v=>!Number.isFinite(v)); A[i]=180-sumKnown; }
      if (A.some(x=>x<=EPS)) return fail('Из этих углов нельзя составить треугольник.');
      const ratios=[]; for(let i=0;i<3;i++) if(givenS[i]) ratios.push(s[i]/Math.sin(rad(A[i])));
      if (ratios.some(x=>!Number.isFinite(x))) return fail('Введённые данные противоречат друг другу.');
      if (ratios.length>1 && ratios.some(x=>!close(x,ratios[0],2e-4))) return fail('Стороны и углы не согласуются по теореме синусов.');
      const k=ratios[0]; for(let i=0;i<3;i++) if(!Number.isFinite(s[i])) s[i]=k*Math.sin(rad(A[i]));
      return finish(s,A,givenS,givenA,'Сумма углов и теорема синусов');
    }
    if (sideCount===2 && angleCount===1) {
      const ai=A.findIndex(Number.isFinite), missingSide=s.findIndex(v=>!Number.isFinite(v));
      const knownIdx=[0,1,2].filter(i=>Number.isFinite(s[i]));
      if (ai===missingSide) { // SAS: angle between known sides
        const [j,k]=knownIdx; s[ai]=Math.sqrt(s[j]**2+s[k]**2-2*s[j]*s[k]*Math.cos(rad(A[ai])));
        if(s[ai]<=EPS) return fail('Из этих данных нельзя составить треугольник.');
        A[j]=deg(Math.acos(clamp((s[ai]**2+s[k]**2-s[j]**2)/(2*s[ai]*s[k])))); A[k]=180-A[ai]-A[j];
        return finish(s,A,givenS,givenA,'Теорема косинусов (две стороны и угол между ними)');
      }
      // SSA can have zero, one, or two solutions
      const paired=ai, other=knownIdx.find(i=>i!==paired);
      if(!Number.isFinite(s[paired])) return missing('для однозначного решения нужен угол напротив одной из известных сторон либо угол между ними');
      const sinOther=s[other]*Math.sin(rad(A[paired]))/s[paired];
      if(sinOther>1+EPS) return fail('Такого треугольника не существует: по теореме синусов получается sin > 1.');
      const base=deg(Math.asin(clamp(sinOther))), options=[base];
      if(!close(base,90) && 180-base+A[paired]<180-EPS) options.push(180-base);
      const solutions=[];
      for(const otherAngle of options){ const xA=[...A]; xA[other]=otherAngle; const third=missingSide; xA[third]=180-xA[paired]-xA[other]; if(xA[third]>EPS){const xs=[...s];xs[third]=xs[paired]*Math.sin(rad(xA[third]))/Math.sin(rad(xA[paired]));solutions.push(finish(xs,xA,givenS,givenA,'Теорема синусов (две стороны и угол)',true));}}
      if(!solutions.length) return fail('Из этих значений нельзя составить треугольник.');
      const result=solutions[0]; result.alternatives=solutions.slice(1); result.ambiguous=solutions.length>1; return result;
    }
    return missing('недостаточно независимых данных для решения');
  }
  function valid(v){ if(v===null||v===undefined||String(v).trim()==='')return NaN; const n=Number(String(v).replace(',','.')); return Number.isFinite(n)?n:NaN; }
  function formatAngle(v){return Number(v.toFixed(3)).toLocaleString('ru-RU',{maximumFractionDigits:3});}
  function fail(message){return {ok:false,type:'error',message};}
  function missing(message){return {ok:false,type:'missing',message:'Недостаточно данных: '+message+'.'};}
  function word(n,a,b,c){const n10=n%10,n100=n%100;return n10===1&&n100!==11?a:n10>=2&&n10<=4&&(n100<10||n100>=20)?b:c;}
  function finish(s,A,givenS,givenA,method,nested=false){
    if(s.some(x=>!Number.isFinite(x)||x<=0)||A.some(x=>!Number.isFinite(x)||x<=0)) return fail('Не удалось получить корректное решение.');
    const semi=(s[0]+s[1]+s[2])/2, area=Math.sqrt(Math.max(0,semi*(semi-s[0])*(semi-s[1])*(semi-s[2])));
    const result={ok:true,sides:s,angles:A,perimeter:2*semi,area,method,givenSides:givenS,givenAngles:givenA,right:A.some(x=>close(x,90,1e-5))};
    return result;
  }
  root.TriangleSolver={solveTriangle};
  if(typeof module!=='undefined') module.exports={solveTriangle};
})(typeof window!=='undefined'?window:globalThis);
