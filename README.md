# Kanken

A kanji handwriting app for Vietnamese learners.

## Run with Docker Compose

You need Docker Compose and a connection URL for an **existing PostgreSQL database**. The stack runs one service, Kanken. It builds the catalog from the included dictionary archives, applies migrations to its own `kanken` schema, and starts the web server.

```sh
git clone git@github.com:hungngocphat01/kanken.git
cd kanken
```

In the checkout, create a local `.env` file with your database URL. Keep the TLS options supplied by your PostgreSQL provider.

```dotenv
DATABASE_URL='postgresql://USER:PASSWORD@DB_HOST/DB_NAME?sslmode=require'
```

```sh
docker compose up -d --wait
docker compose exec kanken node scripts/account.ts USERNAME
```

Enter the initial password when prompted, then open **http://localhost:3000** and sign in. The first build takes a moment. Check startup with `docker compose logs kanken` if the account command isn't ready yet.

For a remote server without a web proxy, forward the port over SSH and open the same URL in your browser.

```sh
ssh -N -L 3000:127.0.0.1:3000 user@server
```

For an existing HTTPS reverse proxy or Portainer with Cloudflare Tunnel and Caddy, see [deployment](docs/deploy.md). See the [developer setup](docs/development.md) for running outside Docker.
