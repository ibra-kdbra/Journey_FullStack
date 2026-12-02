# File Manager CLoud

Web file manager which supports opening files

Inspired by [Thunar File Manager](https://docs.xfce.org/xfce/thunar/start), [Matcha Gtk Theme](https://github.com/vinceliuice/Matcha-gtk-theme) and [Papirus Icons](https://github.com/PapirusDevelopmentTeam/papirus-icon-theme)

![image](https://user-images.githubusercontent.com/63204672/181382489-a4487d8e-ee98-4e96-b2fe-d77bb38dacb7.png)

## Installation

Requirements: Docker with Compose (`docker-compose` is what `deploy.sh` calls), and git.

```sh
git clone --branch cloudv3 --single-branch https://github.com/ibra-kdbra/Journey_FullStack.git cloudv3
cd cloudv3/
cp config.env.example config.env
${EDITOR:-vi} config.env    # set DATA_ROOT, see the table below
./deploy.sh                 # builds and starts the containers
```

Then open `http://localhost:<WEBSITE_PORT>` (port 80 by default).

`config.env` is git-ignored. `deploy.sh` stops with a message if it does not exist.

## Configuration (`config.env`)

The file is a plain `KEY=value` env file. `config.env.example` documents every option inline; the options are:

| Variable | Shipped value | Meaning |
| --- | --- | --- |
| `DATA_ROOT` | `/srv/cloud-data` | Host directory to share, mounted at `/data`. Do not point it at a home directory or anything sensitive. |
| `DATA_ROOT_UID` | `1000` | uid the server runs as. Use the uid that owns `DATA_ROOT` so file ownership stays consistent. |
| `READ_ONLY` | `true` | When `true` nobody can change files, except a holder of `ACCESS_TOKEN`. Set to `false` (and set `ACCESS_TOKEN`) to enable writes. |
| `NON_LOCAL_READ_ONLY` | `true` | When `true`, clients with a non-private IP address (anything outside 10/8, 172.16/12, 192.168/16, 127/8, 169.254/16) are read-only. |
| `ENABLE_HIDDEN_FILES` | `true` | Whether files starting with `_` are indexed. They stay reachable by URL either way. |
| `HIDE_DISK_SIZE` | `false` | Hide the free disk space indicator. |
| `ACCESS_TOKEN` | empty | Secret that, sent as the `Access_Token` cookie, overrides the read-only settings. Leave empty to disable. Keep it secret: it grants write access. |
| `WEBSITE_PORT` | `80` | Host port the website is served on. |

## Development

```sh
cd server/app && npm ci && npm run lint && npm test   # server (node:test)
cd client/app && npm ci && npm run lint && npm run build
```

`./dev.sh` starts both dev servers in tmux. CI (`.github/workflows/ci.yml`) runs the same checks on every push and pull request to this branch.
