# The Storeys relay

Passes locked notes and places between people who read a book together. It can't read them. The design, the limits and the reasons are in [`docs/design/reading-together.md`](../docs/design/reading-together.md).

It runs on Cloudflare's free plan. You need a free account, and no payment card.

```sh
npm install
npx wrangler login     # opens the browser once
npm run deploy         # prints the address, such as https://storeys-relay.<you>.workers.dev
```

Then:

1. Put its address in `app/relay.json` as `url`, and the address of your website as `site`. Invites made in the apps lead there. While `url` is empty, no version has a Friends page.
2. `ALLOW` in `wrangler.jsonc` lists who may use the relay: the website first, then the iPhone, Android and Windows apps. If your website isn't at `https://apoorvachandarp.github.io`, change that part and deploy again.
3. Build the website and the apps again. The address is built into each of them.

| Command | What it does |
|---|---|
| `npm run dev` | Runs the relay on this computer, at `http://localhost:8799` |
| `npm test` | Tests it. `npm run dev` has to be running. |
| `npm run check` | Checks the types |
| `npm run deploy` | Puts it online |

To try the website with the relay on your computer, run this in `app/`:

```sh
STOREYS_RELAY=http://localhost:8799 npm run dev
```
