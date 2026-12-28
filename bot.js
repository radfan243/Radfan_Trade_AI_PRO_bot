'use strict';
const TelegramBot=require('node-telegram-bot-api');
const {analyze}=require('./analysis-engine');
const token=process.env.TELEGRAM_BOT_TOKEN;
if(!token){console.error('Missing TELEGRAM_BOT_TOKEN');process.exit(1);}
const bot=new TelegramBot(token,{polling:true});
const markets={XAUUSD:{name:'الذهب XAUUSD',ticker:'XAUUSD=X',digits:2,tv:'OANDA:XAUUSD'},EURUSD:{name:'اليورو EURUSD',ticker:'EURUSD=X',digits:5,tv:'OANDA:EURUSD'},BTCUSD:{name:'البيتكوين BTCUSD',ticker:'BTC-USD',digits:2,tv:'BITSTAMP:BTCUSD'}};
const subscribers=new Set();let busy=false;
const keyboard={inline_keyboard:[[{text:'🥇 الذهب XAUUSD',callback_data:'asset:XAUUSD'}],[{text:'💶 EURUSD',callback_data:'asset:EURUSD'}],[{text:'₿ BTCUSD',callback_data:'asset:BTCUSD'}],[{text:'🔔 تشغيل التنبيهات',callback_data:'alerts:on'},{text:'🔕 إيقافها',callback_data:'alerts:off'}]]};
async function candles(ticker,interval){const u=new URL('https://query1.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(ticker));u.searchParams.set('range',interval==='1h'?'1mo':'5d');u.searchParams.set('interval',interval);const res=await fetch(u,{headers:{'User-Agent':'Mozilla/5.0'},signal:AbortSignal.timeout(15000)});if(!res.ok)throw Error('مصدر الأسعار غير متاح: '+res.status);const j=await res.json(),r=j.chart?.result?.[0],q=r?.indicators?.quote?.[0];if(!r||!q)throw Error('لم تصل بيانات الشموع.');const out=[];for(let i=0;i<r.timestamp.length;i++){const o=q.open[i],h=q.high[i],l=q.low[i],c=q.close[i];if([o,h,l,c].every(Number.isFinite))out.push({time:r.timestamp[i],open:o,high:h,low:l,close:c,volume:q.volume?.[i]||0});}out.pop();if(out.length<80)throw Error('البيانات غير كافية على '+interval);return out;}
async function getSignal(sym){const m=markets[sym];const frames=await Promise.all(['5m','15m','1h'].map(async tf=>({tf,data:await candles(m.ticker,tf)})));const results=frames.map(x=>({tf:x.tf,...analyze(x.data)}));const direction=results.every(x=>x.direction==='BUY')?'BUY':results.every(x=>x.direction==='SELL')?'SELL':'WAIT';const h1=results[2],base=h1.levels&&direction!=='WAIT'?{...h1.levels,entry:h1.entry}:null;return {m,results,direction,h1,levels:base,closes:frames[1].data.slice(-48).map(x=>x.close)};}
function report(r){const d=r.m.digits,fmt=x=>Number(x).toFixed(d),label={BUY:'🟢 شراء BUY',SELL:'🔴 بيع SELL',WAIT:'🟡 انتظار WAIT'}[r.direction];let s='🤖 *Radfan Trade AI PRO*\n'+r.m.name+'\n\n*الإشارة: '+label+'*\n\n*توافق الأطر:*\n'+r.results.map(x=>x.tf+' — '+x.direction).join('\n');if(r.levels)s+='\n\n*مستويات H1 المرجعية*\nالدخول: `'+fmt(r.levels.entry)+'`\nوقف SL: `'+fmt(r.levels.stop)+'`\nTP1: `'+fmt(r.levels.tp1)+'`\nTP2: `'+fmt(r.levels.tp2)+'`\nTP3: `'+fmt(r.levels.tp3)+'`';else s+='\n\nلا توجد إشارة متوافقة؛ انتظر.';if(r.h1.reasons.length)s+='\n\n*أسباب H1:*\n'+r.h1.reasons.map(x=>'• '+x).join('\n');s+='\n\nEMA20: '+fmt(r.h1.ema20)+' | EMA50: '+fmt(r.h1.ema50)+'\nRSI: '+Number(r.h1.rsi).toFixed(1)+' | '+r.h1.candle+'\nBOS: '+r.h1.bos+' | '+r.h1.sweep+' | '+r.h1.fvg;return s+'\n\n📉 المصدر: Yahoo Finance العام، ليس سعر OneRoyal/MT5 المباشر وقد يتأخر أو يختلف.\n⚠️ مستويات تعليمية تجريبية وليست ضماناً. تحقق من السعر والسبريد قبل أي قرار. البوت لا ينفذ صفقات.';}
function chartUrl(r){const config={type:'line',data:{labels:r.closes.map((_,i)=>String(i+1)),datasets:[{label:r.m.name,data:r.closes,fill:false,borderWidth:2,pointRadius:0}]},options:{title:{display:true,text:'Radfan Trade AI PRO — '+r.m.name},legend:{display:false},scales:{xAxes:[{display:false}],yAxes:[{scaleLabel:{display:true,labelString:'السعر'}}]}}};return 'https://quickchart.io/chart?width=900&height=450&format=png&backgroundColor=white&c='+encodeURIComponent(JSON.stringify(config));}
async function send(chatId,sym){const wait=await bot.sendMessage(chatId,'⏳ جارٍ تحليل M5 وM15 وH1...');try{const r=await getSignal(sym);await bot.editMessageText(report(r),{chat_id:chatId,message_id:wait.message_id,parse_mode:'Markdown'});try{await bot.sendPhoto(chatId,chartUrl(r),{caption:r.m.name+' — مخطط إغلاق آخر 48 شمعة (ليس شموعاً يابانية).'});}catch(e){await bot.sendMessage(chatId,'تعذر إرسال صورة الرسم؛ افتح شارت TradingView: https://www.tradingview.com/chart/?symbol='+encodeURIComponent(r.m.tv));}await bot.sendMessage(chatId,'فتح الشارت على TradingView: https://www.tradingview.com/chart/?symbol='+encodeURIComponent(r.m.tv));}catch(e){await bot.editMessageText('تعذر التحليل: '+e.message+'\nحاول لاحقاً.',{chat_id:chatId,message_id:wait.message_id});}}
bot.onText(/^\/start(?:@\w+)?$/,m=>bot.sendMessage(m.chat.id,'مرحباً بك في Radfan Trade AI PRO.\nبوت مستقل لإشارات وتحليل الأسواق فقط؛ لا يفتح أو يغلق صفقات.\nاختر السوق من الأزرار.',{reply_markup:keyboard}));
bot.onText(/^\/help$/,m=>bot.sendMessage(m.chat.id,'الأوامر:\n/start — القائمة\n/analyze XAUUSD\n/analyze EURUSD\n/analyze BTCUSD\n/alerts_on — تشغيل التنبيهات\n/alerts_off — إيقاف التنبيهات'));
bot.onText(/^\/analyze(?:@\w+)?(?:\s+([A-Za-z0-9]+))?$/,(m,a)=>{const sym=(a[1]||'XAUUSD').toUpperCase();if(!markets[sym])return bot.sendMessage(m.chat.id,'الأسواق المتاحة: XAUUSD وEURUSD وBTCUSD');return send(m.chat.id,sym);});
bot.onText(/^\/alerts_on$/,m=>{subscribers.add(m.chat.id);bot.sendMessage(m.chat.id,'🔔 التنبيهات مفعلة لهذه الجلسة.');});
bot.onText(/^\/alerts_off$/,m=>{subscribers.delete(m.chat.id);bot.sendMessage(m.chat.id,'🔕 تم إيقاف التنبيهات.');});
bot.on('callback_query',async q=>{await bot.answerCallbackQuery(q.id);const [action,value]=String(q.data||'').split(':');if(action==='asset'&&markets[value])return send(q.message.chat.id,value);if(action==='alerts'){if(value==='on')subscribers.add(q.message.chat.id);else subscribers.delete(q.message.chat.id);return bot.sendMessage(q.message.chat.id,value==='on'?'🔔 تم تفعيل التنبيهات.':'🔕 تم إيقافها.');}});
bot.on('polling_error',e=>console.error('Telegram polling:',e.message));
const lastAlert=new Map();
async function pollAlerts(){
 if(busy||subscribers.size===0)return;
 busy=true;
 try{
  for(const sym of Object.keys(markets)){
   try{
    const r=await getSignal(sym);
    if(r.direction==='WAIT')continue;
    const key=sym+':'+r.direction+':'+r.h1.lastTime;
    if(lastAlert.get(sym)===key)continue;
    lastAlert.set(sym,key);
    for(const chatId of subscribers){
     try{
      await bot.sendMessage(chatId,'🔔 *إشارة متوافقة جديدة*\\n'+report(r),{parse_mode:'Markdown'});
      await bot.sendMessage(chatId,'شارت TradingView: https://www.tradingview.com/chart/?symbol='+encodeURIComponent(r.m.tv));
     }catch(e){console.error('Alert delivery failed:',e.message);}
    }
   }catch(e){console.error('Alert analysis failed for',sym,e.message);}
  }
 }finally{busy=false;}
}
setInterval(pollAlerts,5*60*1000);
setTimeout(pollAlerts,15000);
console.log('Radfan Trade AI PRO bot started — signal-only.');
