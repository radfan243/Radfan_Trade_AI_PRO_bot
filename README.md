# Radfan Trade AI PRO Bot

Telegram signal-only bot. This repository is separate from GOLDAN AI and GeoScan-AI.

## Cloudflare Workers deployment (webhook)

The Cloudflare entry point is `worker.js`; it uses Telegram webhooks and does not need a continuously running Node polling process.

1. In Cloudflare Workers & Pages, create a Worker connected to this GitHub repository (or deploy the repository with Wrangler).
2. Set the Worker entry point to `worker.js` (the included `wrangler.toml` already declares it).
3. Add these Worker environment variables as secrets:
   - `TELEGRAM_BOT_TOKEN`: token from BotFather.
   - `SETUP_SECRET`: a separate long random value chosen by you; do not reuse the Telegram token.
4. Deploy the Worker and copy its `workers.dev` URL.
5. Open `https://YOUR-WORKER-URL/setup?key=YOUR-SETUP-SECRET` once to register the Telegram webhook. A JSON response with `"ok": true` confirms setup.
6. Open the Telegram bot and send `/start`.

Keep both values private. Do not put secrets in GitHub files or source code. If the setup URL is shared, rotate `SETUP_SECRET` after webhook registration.

## Local Node polling version

The original `bot.js` remains available for a Node.js worker:
- Build: `npm install`
- Start: `npm start`
- Secret: `TELEGRAM_BOT_TOKEN`

## Features and limitations

- Commands: `/start`, `/help`, `/analyze XAUUSD`, `/analyze EURUSD`, `/analyze BTCUSD`.
- M5, M15 and H1 agreement required for BUY/SELL; otherwise WAIT.
- EMA20/EMA50, RSI14, ATR14, simplified BOS, liquidity sweep, FVG and selected candle patterns.
- Signal-only: no broker login, MT5 connection, order placement, modification or closing.
- Price data comes from public Yahoo Finance endpoints, not OneRoyal/MT5 live prices; it may be delayed, unavailable, rate-limited or different from broker quotes.
- Chart image is a close-price line, not Japanese candlesticks. SMC labels are simplified algorithmic observations.
- No profitability or accuracy guarantee. Verify prices and risk independently.
- Cloudflare Workers is request-driven. This version does not run a permanent polling loop or scheduled alert scanner; it responds when users send commands or tap market buttons.
- Free-plan quotas and policies can change. Check Cloudflare's current limits before relying on it.

## Tests for the original Node version

Requires Node.js 20+:
`npm install && npm run check && npm test`
