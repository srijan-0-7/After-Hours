# Hosting

Pick one. All of them give players a link that opens in a browser.

| | Cost | Your PC must stay on | Good for |
|---|---|---|---|
| [Temporary link](#temporary-link) | Free | Yes | An evening with friends |
| [Cloudflare Workers](#cloudflare-workers) | Free tier | No | A permanent public link |
| [Docker](#docker) | Your server | No | Full control |

## Temporary link

Install [`cloudflared`](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/), then:

```sh
python launch.py --share
```

On Windows, double-click **Host-Friends.cmd**. Share the printed `trycloudflare.com` address. It lasts while the window is open, and a new
start gives a new address. **Go-Online.cmd** does the same from a released copy, so your edits do not disturb players.

Anyone with the link can join.

## Cloudflare Workers

The folder `cloudflare/` holds a second server, written for Workers and Durable Objects, with the same rooms, sports, chat and tree. You need
Node.js, Python and a free Cloudflare account.

On Windows run **Put-On-Cloudflare.cmd**. On any system:

```sh
python cloudflare/build.py            # copies the public files to cloudflare/public
cd cloudflare
npx wrangler@4 login
npx wrangler@4 deploy
npx wrangler@4 secret put ADMIN_KEY   # password for /admin, at least 10 characters
```

Run the first and fourth line again after every change. The name of the Worker is in `cloudflare/wrangler.jsonc`.

To try it on your computer first:

```sh
cd cloudflare && npx wrangler@4 dev --port 8787
python cloudflare/check.py http://127.0.0.1:8787      # in a second window, from the project folder
```

Cloudflare's free plan has daily limits. Look at them before you share the link widely.

## Docker

```sh
docker build -t nita-after-hours .
docker run -d -p 8080:8080 -v nita-data:/data nita-after-hours
```

Put it behind HTTPS and allow WebSocket upgrades on `/live`, `/tree`, `/campus`, `/hoops`, `/cricket` and `/rackets`. Run **one** copy: rooms live in memory.

## Settings

| Variable | Default | Meaning |
|---|---|---|
| `HOST`, `PORT` | `127.0.0.1`, `8765` | Address of `server.py` |
| `NITA_TREE_DB`, `NITA_STATS_DB` | beside `server.py` | Tree notes, visit counts |
| `NITA_HOOPS_DB`, `NITA_CRICKET_DB`, `NITA_RACKETS_DB` | beside `server.py` | Sports records |
| `CRICKET_WORKERS` | up to 4 | Cricket processes, 44 rooms each |
| `NITA_GATE` | `1` | `0` turns the Node.js front door off. Fine up to about 80 players |

A player in a sports match uses about 15 to 19 KB/s of upload.

## Private data

The `.sqlite3` files and `admin.json` hold names, notes and password data. They are ignored by git. Never publish them, and back them up with
SQLite's own backup command.

## Looking after the tree

Three reports hide a note. In the project folder, with the same `NITA_TREE_DB`:

```sh
python tree.py reports
python tree.py hide 42
python tree.py restore 42
```

Names are not verified and there is no other moderation. Check the reports often if your link is public.
