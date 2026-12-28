# Radfan Trade AI PRO Bot

Standalone Telegram bot project. This repository is separate from GOLDAN AI, GeoScan-AI, and the older dashboard repository.

## Features
- Telegram commands: /start, /help, /analyze XAUUSD, /analyze EURUSD, /analyze BTCUSD.
- Arabic BUY / SELL / WAIT report.
- M5, M15 and H1 confirmation; BUY/SELL only when all three agree.
- Reference entry, stop loss and TP1/TP2/TP3 when confirmed.
- EMA20/EMA50, RSI14, ATR14, simple BOS, recent liquidity sweep, three-candle FVG and selected candle patterns.
- Attempts to send a simple close-price line chart and provides a TradingView link.
- Optional in-memory Telegram alert subscriptions.

## Safety and limitations
- Signal-only: no broker login, no MT5 connection, no order placement, modification or closing.
- Public Yahoo Finance data (XAUUSD=X, EURUSD=X, BTC-USD) is not OneRoyal/MT5 live pricing and may be delayed, unavailable, rate-limited or different from broker quotes and spreads.
- The chart image is a close-price line, not a candlestick screenshot.
- SMC labels are simplified algorithmic observations, not a complete discretionary SMC system.
- No profitability, accuracy or win-rate claim. Verify all prices and risk on demo.
- Alert subscriptions are memory-only and are lost when the process restarts.
- A Telegram polling process needs an always-on Node.js worker. Do not assume free hosting keeps it running 24/7.

## Run locally
Requires Node.js 20+.
1. npm install
2. Set TELEGRAM_BOT_TOKEN from BotFather as an environment secret. Never commit the token.
3. npm start
4. Validate: npm run check && npm test

## Deploy
Use a persistent Node.js background worker with repository root as working directory:
- Build: npm install
- Start: npm start
- Secret environment variable: TELEGRAM_BOT_TOKEN

A background worker is the correct process type for polling. Confirm current provider pricing and sleep policy before choosing a plan.
