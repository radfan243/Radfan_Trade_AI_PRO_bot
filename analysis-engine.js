'use strict';
function ema(a,p){if(a.length<p)return null;let v=a.slice(0,p).reduce((s,x)=>s+x,0)/p,k=2/(p+1);for(let i=p;i<a.length;i++)v=a[i]*k+v*(1-k);return v;}
function rsi(a,p=14){if(a.length<=p)return null;let g=0,l=0;for(let i=1;i<=p;i++){let d=a[i]-a[i-1];g+=Math.max(d,0);l+=Math.max(-d,0);}g/=p;l/=p;for(let i=p+1;i<a.length;i++){let d=a[i]-a[i-1];g=(g*(p-1)+Math.max(d,0))/p;l=(l*(p-1)+Math.max(-d,0))/p;}return l===0?100:100-100/(1+g/l);}
function atr(rows,p=14){if(rows.length<=p)return null;let tr=[];for(let i=1;i<rows.length;i++){let c=rows[i],q=rows[i-1];tr.push(Math.max(c.high-c.low,Math.abs(c.high-q.close),Math.abs(c.low-q.close)));}let v=tr.slice(0,p).reduce((s,x)=>s+x,0)/p;for(let i=p;i<tr.length;i++)v=(v*(p-1)+tr[i])/p;return v;}
function analyze(rows){
 if(!Array.isArray(rows)||rows.length<80)throw Error('يلزم 80 شمعة مكتملة على الأقل.');
 const c=rows.map(x=>x.close),last=rows.at(-1),e20=ema(c,20),e50=ema(c,50),rv=rsi(c),av=atr(rows);
 const recent=rows.slice(-21,-1),hi=Math.max(...recent.map(x=>x.high)),lo=Math.min(...recent.map(x=>x.low));
 const sweepLow=last.low<lo&&last.close>lo,sweepHigh=last.high>hi&&last.close<hi;
 const prior=rows.slice(-15,-1),swingHigh=Math.max(...prior.map(x=>x.high)),swingLow=Math.min(...prior.map(x=>x.low));
 const bosUp=last.close>swingHigh,bosDown=last.close<swingLow;
 const a=rows.at(-3),bullFvg=last.low>a.high,bearFvg=last.high<a.low;
 const body=Math.abs(last.close-last.open),range=Math.max(last.high-last.low,1e-9);
 const lower=Math.min(last.open,last.close)-last.low,upper=last.high-Math.max(last.open,last.close);
 let candle='لا يوجد نموذج واضح';
 if(body/range<.08)candle='Doji';
 else if(lower>body*2&&upper<body&&last.close>last.open)candle='Hammer';
 else if(upper>body*2&&lower<body&&last.close<last.open)candle='Shooting Star';
 else {const p=rows.at(-2);if(last.close>last.open&&p.close<p.open&&last.close>=p.open&&last.open<=p.close)candle='Bullish Engulfing';else if(last.close<p.open&&p.close>p.open&&last.open>=p.close&&last.close<=p.open)candle='Bearish Engulfing';}
 const buy=[],sell=[];
 if(e20>e50&&last.close>e20)buy.push('اتجاه EMA صاعد');if(e20<e50&&last.close<e20)sell.push('اتجاه EMA هابط');
 if(rv>=50&&rv<=72)buy.push('زخم RSI إيجابي');if(rv<=50&&rv>=28)sell.push('زخم RSI سلبي');
 if(bosUp)buy.push('BOS صاعد');if(bosDown)sell.push('BOS هابط');
 if(sweepLow)buy.push('سحب سيولة من القيعان');if(sweepHigh)sell.push('سحب سيولة من القمم');
 if(bullFvg)buy.push('FVG صاعد حديث');if(bearFvg)sell.push('FVG هابط حديث');
 if(['Hammer','Bullish Engulfing'].includes(candle))buy.push('نموذج شموع '+candle);
 if(['Shooting Star','Bearish Engulfing'].includes(candle))sell.push('نموذج شموع '+candle);
 const direction=buy.length>=3&&buy.length>sell.length?'BUY':sell.length>=3&&sell.length>buy.length?'SELL':'WAIT';
 const stopDistance=Math.max(av||0,Math.abs(last.close)*.0005)*1.2,sign=direction==='BUY'?1:-1;
 const levels=direction==='WAIT'?null:{entry:last.close,stop:last.close-sign*stopDistance,tp1:last.close+sign*stopDistance,tp2:last.close+sign*stopDistance*2,tp3:last.close+sign*stopDistance*3};
 return {direction,entry:last.close,ema20:e20,ema50:e50,rsi:rv,atr:av,candle,bos:bosUp?'BOS صاعد':bosDown?'BOS هابط':'—',sweep:sweepLow?'سحب سيولة من القاع':sweepHigh?'سحب سيولة من القمة':'—',fvg:bullFvg?'FVG صاعد':bearFvg?'FVG هابط':'—',reasons:direction==='BUY'?buy:direction==='SELL'?sell:[...buy,...sell].slice(0,4),levels,lastTime:last.time};
}
module.exports={analyze,ema,rsi,atr};
