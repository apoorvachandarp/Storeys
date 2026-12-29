# The Storeys relay

Passes locked notes and places between people who read a book together. It can't read them. The design, the limits and the reasons are in [`docs/design/reading-together.md`](../docs/design/reading-together.md).

It runs on Cloudflare's free plan. You need a free account, and no payment card.

```sh
npm install
npx wrangler login     # opens the browser once
npm run deploy         # prints the address, such as https://storeys-relay.<you>.workers.dev
```

Then:

1. Put the address in `app/relay.json`. While it's empty, the website has no Together tab.
2. If your website isn't at `https://apoorvachandarp.github.io`, change `ALLOW` in `wrangler.jsonc` and deploy again.
3. Build the website with `npm run web` in `app/`.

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
