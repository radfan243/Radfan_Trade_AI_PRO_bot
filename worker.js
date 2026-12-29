'use strict';

import { analyze } from './analysis-engine-worker.js';

const MARKETS = {
  XAUUSD: { name: 'الذهب XAUUSD', ticker: 'XAUUSD=X', digits: 2, tv: 'OANDA:XAUUSD' },
  EURUSD: { name: 'اليورو EURUSD', ticker: 'EURUSD=X', digits: 5, tv: 'OANDA:EURUSD' },
  BTCUSD: { name: 'البيتكوين BTCUSD', ticker: 'BTC-USD', digits: 2, tv: 'BITSTAMP:BTCUSD' }
};

function keyboard() {
  return { inline_keyboard: [
    [{ text: '🥇 الذهب XAUUSD', callback_data: 'asset:XAUUSD' }],
    [{ text: '💶 EURUSD', callback_data: 'asset:EURUSD' }],
    [{ text: '₿ BTCUSD', callback_data: 'asset:BTCUSD' }]
  ] };
}

async function telegram(env, method, body) {
  const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body)
  });
  const data = await res.json();
  if (!res.ok || !data.ok) throw new Error(data.description || `Telegram API ${res.status}`);
  return data.result;
}

async function candles(ticker, interval) {
  const url = new URL('https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(ticker));
  url.searchParams.set('range', interval === '1h' ? '1mo' : '5d');
  url.searchParams.set('interval', interval);
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error('مصدر الأسعار غير متاح: ' + res.status);
  const json = await res.json(), result = json.chart?.result?.[0], quote = result?.indicators?.quote?.[0];
  if (!result || !quote) throw new Error('لم تصل بيانات الشموع.');
  const rows = [];
  for (let i = 0; i < (result.timestamp || []).length; i++) {
    const o = quote.open?.[i], h = quote.high?.[i], l = quote.low?.[i], c = quote.close?.[i];
    if ([o, h, l, c].every(Number.isFinite)) rows.push({ time: result.timestamp[i], open: o, high: h, low: l, close: c, volume: quote.volume?.[i] || 0 });
  }
  rows.pop();
  if (rows.length < 80) throw new Error('البيانات غير كافية على ' + interval);
  return rows;
}

async function getSignal(symbol) {
  const market = MARKETS[symbol];
  const frames = await Promise.all(['5m', '15m', '1h'].map(async tf => ({ tf, data: await candles(market.ticker, tf) })));
  const results = frames.map(frame => ({ tf: frame.tf, ...analyze(frame.data) }));
  const direction = results.every(x => x.direction === 'BUY') ? 'BUY' : results.every(x => x.direction === 'SELL') ? 'SELL' : 'WAIT';
  const h1 = results[2];
  const levels = h1.levels && direction !== 'WAIT' ? { ...h1.levels, entry: h1.entry } : null;
  return { market, results, direction, h1, levels, closes: frames[1].data.slice(-48).map(x => x.close) };
}

function report(r) {
  const digits = r.market.digits, fmt = value => Number(value).toFixed(digits);
  const label = { BUY: '🟢 شراء BUY', SELL: '🔴 بيع SELL', WAIT: '🟡 انتظار WAIT' }[r.direction];
  let message = '🤖 *Radfan Trade AI PRO*\n' + r.market.name + '\n\n*الإشارة: ' + label + '*\n\n*توافق الأطر:*\n' +
    r.results.map(x => x.tf + ' — ' + x.direction).join('\n');
  if (r.levels) message += '\n\n*مستويات H1 المرجعية*\nالدخول: `' + fmt(r.levels.entry) + '`\nوقف SL: `' + fmt(r.levels.stop) +
    '`\nTP1: `' + fmt(r.levels.tp1) + '`\nTP2: `' + fmt(r.levels.tp2) + '`\nTP3: `' + fmt(r.levels.tp3) + '`';
  else message += '\n\nلا توجد إشارة متوافقة؛ انتظر.';
  if (r.h1.reasons.length) message += '\n\n*أسباب H1:*\n' + r.h1.reasons.map(x => '• ' + x).join('\n');
  message += '\n\nEMA20: ' + fmt(r.h1.ema20) + ' | EMA50: ' + fmt(r.h1.ema50) +
    '\nRSI: ' + Number(r.h1.rsi).toFixed(1) + ' | ' + r.h1.candle +
    '\nBOS: ' + r.h1.bos + ' | ' + r.h1.sweep + ' | ' + r.h1.fvg;
  return message + '\n\n📉 المصدر: Yahoo Finance العام، ليس سعر OneRoyal/MT5 المباشر وقد يتأخر أو يختلف.\n⚠️ مستويات تعليمية تجريبية وليست ضماناً. تحقق من السعر والسبريد قبل أي قرار. البوت لا ينفذ صفقات.';
}

function chartUrl(r) {
  const config = { type: 'line', data: { labels: r.closes.map((_, i) => String(i + 1)),
    datasets: [{ label: r.market.name, data: r.closes, fill: false, borderWidth: 2, pointRadius: 0 }] },
    options: { title: { display: true, text: 'Radfan Trade AI PRO — ' + r.market.name }, legend: { display: false },
      scales: { xAxes: [{ display: false }], yAxes: [{ scaleLabel: { display: true, labelString: 'السعر' } }] } } };
  return 'https://quickchart.io/chart?width=900&height=450&format=png&backgroundColor=white&c=' + encodeURIComponent(JSON.stringify(config));
}

async function sendAnalysis(env, chatId, symbol) {
  const wait = await telegram(env, 'sendMessage', { chat_id: chatId, text: '⏳ جارٍ تحليل M5 وM15 وH1...' });
  try {
    const result = await getSignal(symbol);
    await telegram(env, 'editMessageText', { chat_id: chatId, message_id: wait.message_id, text: report(result), parse_mode: 'Markdown' });
    try {
      await telegram(env, 'sendPhoto', { chat_id: chatId, photo: chartUrl(result), caption: result.market.name + ' — مخطط إغلاق آخر 48 شمعة (ليس شموعاً يابانية).' });
    } catch (_) {
      await telegram(env, 'sendMessage', { chat_id: chatId, text: 'تعذر إرسال صورة الرسم؛ افتح TradingView: https://www.tradingview.com/chart/?symbol=' + encodeURIComponent(result.market.tv) });
    }
    await telegram(env, 'sendMessage', { chat_id: chatId, text: 'فتح الشارت على TradingView: https://www.tradingview.com/chart/?symbol=' + encodeURIComponent(result.market.tv) });
  } catch (error) {
    await telegram(env, 'editMessageText', { chat_id: chatId, message_id: wait.message_id, text: 'تعذر التحليل: ' + error.message + '\nحاول لاحقاً.' });
  }
}

async function handleUpdate(env, update) {
  if (update.callback_query) {
    const query = update.callback_query;
    await telegram(env, 'answerCallbackQuery', { callback_query_id: query.id });
    const [action, value] = String(query.data || '').split(':');
    if (action === 'asset' && MARKETS[value] && query.message?.chat?.id) await sendAnalysis(env, query.message.chat.id, value);
    return;
  }
  const message = update.message;
  if (!message?.chat?.id || typeof message.text !== 'string') return;
  const chatId = message.chat.id, text = message.text.trim();
  if (/^\/start(?:@\w+)?$/.test(text)) {
    await telegram(env, 'sendMessage', { chat_id: chatId,
      text: 'مرحباً بك في Radfan Trade AI PRO.\nبوت مستقل لإشارات وتحليل الأسواق فقط؛ لا يفتح أو يغلق صفقات.\nاختر السوق من الأزرار.',
      reply_markup: keyboard() });
  } else if (/^\/help(?:@\w+)?$/.test(text)) {
    await telegram(env, 'sendMessage', { chat_id: chatId, text: 'الأوامر:\n/start — القائمة\n/analyze XAUUSD\n/analyze EURUSD\n/analyze BTCUSD' });
  } else {
    const match = text.match(/^\/analyze(?:@\w+)?(?:\s+([A-Za-z0-9]+))?$/i);
    if (match) {
      const symbol = (match[1] || 'XAUUSD').toUpperCase();
      if (!MARKETS[symbol]) await telegram(env, 'sendMessage', { chat_id: chatId, text: 'الأسواق المتاحة: XAUUSD وEURUSD وBTCUSD' });
      else await sendAnalysis(env, chatId, symbol);
    }
  }
}

export default {
  async fetch(request, env) {
    if (!env.TELEGRAM_BOT_TOKEN) return new Response('Missing TELEGRAM_BOT_TOKEN', { status: 500 });
    const url = new URL(request.url);
    if (url.pathname === '/setup' && request.method === 'GET') {
      if (!env.SETUP_SECRET || url.searchParams.get('key') !== env.SETUP_SECRET) return new Response('Unauthorized', { status: 401 });
      const webhook = url.origin + '/telegram/' + env.TELEGRAM_BOT_TOKEN;
      const result = await telegram(env, 'setWebhook', { url: webhook, allowed_updates: ['message', 'callback_query'], drop_pending_updates: true });
      return Response.json({ ok: true, webhook_set: result });
    }
    if (url.pathname !== '/telegram/' + env.TELEGRAM_BOT_TOKEN) return new Response('Not found', { status: 404 });
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
    try {
      await handleUpdate(env, await request.json());
      return new Response('ok');
    } catch (error) {
      console.error('Telegram update failed:', error);
      return new Response('Update failed', { status: 500 });
    }
  }
};
