<p align="center">
  <img src="https://github.com/KenWeTech/Leaf-Ledger/blob/main//Leaf-Ledger/public/assets/logo.png?raw=true" alt="PanelKeeper Logo" width="200"/>
</p>

# Leaf Ledger

A self-hosted cannabis inventory tracker and personal session journal. Keep track of your strains, manage your stash, log sessions, and revisit your favorites — all from a single web interface with your data stored locally.

## Features

- **The Rollup** — an overview of your strains, stash, remaining quantities, low stock, session count, and remaining stash value.
- **Strains** — catalog strains by type, THC and CBD percentages, brand, and other details.
- **Stash** — track separate purchases, amounts paid, remaining quantities, stock history, and storage details. Each purchase has its own cost.
- **Session Log** — record consumption, methods, effects, duration, and notes. Logged consumption updates the associated stash item.
- **Sticky Picks** — keep your favorite strains close at hand.
- **Blaze Up?** — get a random pick from your available strains.
- **Need To Releaf** — set a Releaf Point for each stash item and use **Re-Up?** to find items that are running low.
- **Flexible measurements** — grams, ounces (including ounces + grams), milligrams, kilograms, pounds, milliliters, liters, US fluid ounces, and pieces. Compatible units are converted without combining weight, volume, and counts.
- **Private, self-hosted access** — single-account login, responsive web interface, local network discovery, and SQLite backup and restore.

## Installation

### Docker (recommended)

Prebuilt images are distributed through GitHub Container Registry for `linux/amd64` and `linux/arm64`.

```bash
docker run -d \
  --name leaf-ledger \
  --restart unless-stopped \
  -p 4420:4420 \
  -v leaf-ledger-data:/app/data \
  ghcr.io/kenwetech/leaf-ledger:latest
```

Open `http://localhost:4420` or `http://<server-ip>:4420` from another device on your network.

#### Docker Compose

```yaml
services:
  leaf-ledger:
    image: ghcr.io/kenwetech/leaf-ledger:latest
    container_name: leaf-ledger
    restart: unless-stopped
    ports:
      - "4420:4420"
    volumes:
      - leaf-ledger-data:/app/data

volumes:
  leaf-ledger-data:
```

Start with `docker compose up -d`. If you use a bind mount instead of a named volume, ensure the data directory is writable by the container user (UID 1000).

### Local network discovery (mDNS)

Leaf Ledger advertises its service as `leafledger.local`. For the best mDNS compatibility on Linux, use host networking instead of bridge networking:

```bash
docker run -d \
  --name leaf-ledger \
  --restart unless-stopped \
  --network host \
  -v leaf-ledger-data:/app/data \
  ghcr.io/kenwetech/leaf-ledger:latest
```

With host networking, omit port mappings. For Compose, replace `ports` with `network_mode: host`.

Open `http://leafledger.local:4420` on a device that supports mDNS. Discovery depends on your network allowing multicast UDP 5353 and may not work across VLANs or with some Docker Desktop configurations. You can always connect using the server's IP address. Set `MDNS_ENABLED=false` to disable discovery.

### Node.js

Alternatively, download or clone the repository and use Node.js 24 or newer:

```bash
cd Leaf-Ledger
npm install
npm start
```

Run these commands from the application directory containing `package.json`.

## First run

Open Leaf Ledger and create your account. There are no default credentials or required login environment variables. Complete account setup on a trusted network before exposing the application through a public URL.

The application supports one account. Change your username or password in Settings, accessible via the gear below the dashboard. Passwords require at least eight characters by default; shorter nonempty passwords can be explicitly allowed. Use a strong password for remote access.

## Configuration

No `.env` file is required. To customize a native installation, copy `example.env` to `.env` in the application directory. For Docker, use environment variables or Compose's `environment` section.

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `4420` | HTTP or HTTPS listening port. |
| `ENABLE_HTTPS` | `false` | Enable HTTPS directly in Leaf Ledger. |
| `REVERSE_PROXY_ENABLED` | `false` | Enable trusted reverse proxy support (one proxy hop). |
| `MDNS_ENABLED` | `true` | Advertise the application on the local network. |
| `DATA_DIR` | `./data` (`/app/data` in Docker) | Persistent data directory. |
| `SESSION_SECRET` | Automatically generated | Optional session signing secret. When omitted, it is generated and saved in the account database. |

### HTTPS and reverse proxies

For Nginx Proxy Manager, Cloudflare Tunnel, or another TLS-terminating reverse proxy, set:

```dotenv
ENABLE_HTTPS=false
REVERSE_PROXY_ENABLED=true
```

Point the proxy to Leaf Ledger's HTTP backend on port `4420`. No local certificates are required. Only enable proxy trust with a trusted proxy; restrict direct backend access to trusted devices. Use HTTPS for internet-facing access.

For native HTTPS, set `ENABLE_HTTPS=true` and supply `cert.pem` and `key.pem` in the application's `ssl` directory (mount it at `/app/ssl` for Docker). Use a certificate trusted for your hostname. HTTPS uses the same configured port as HTTP; only one protocol is served directly at a time.

## Backups and account recovery

Open **Settings > Database Management** to export or restore your ledger. Importing a backup replaces the current ledger and creates a recovery snapshot in the data directory's `backups` folder. Account credentials are kept separately and are not included in ledger exports.

For a complete backup, stop Leaf Ledger and copy the entire persistent data directory. Keep backups private and run only one application instance per data directory.

If you forget your login, stop Leaf Ledger and rename `accounts.sqlite` and any matching `accounts.sqlite-wal` or `accounts.sqlite-shm` files in the data directory. Restart and create a new account on a trusted network. Do not remove `leaf-ledger-db.sqlite`; it contains your ledger.
