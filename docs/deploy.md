# Deployment

[Start with Docker Compose](../README.md#run-with-docker-compose) for any Docker host. The default stack builds and runs one container. Provide a connection URL to an existing PostgreSQL database with whatever TLS options your provider requires. The database role needs permission to create the `kanken` schema at first start, or ownership of that schema if it is pre-created. Startup runs the versioned migrations in that schema before launching the app.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Required. PostgreSQL URL reachable from the Kanken container. |
| `KANKEN_PORT` | Published host port. Defaults to `3000`. |
| `KANKEN_BIND` | Host address used for the published port. Defaults to `127.0.0.1`. |
| `KANKEN_ORIGIN` | Public origin used by login and cookie validation. Defaults to `http://localhost` with the published port. Use the exact HTTPS origin for public access. |

If the PostgreSQL URL uses a private CA, mount that CA read-only into the Kanken container and point `sslrootcert` at its path inside the container. If PostgreSQL runs on the Docker host, the URL needs a hostname or address reachable from inside the container. A loopback address in the URL refers to the Kanken container itself.

## Use an existing reverse proxy

With a host-level proxy, leave Kanken bound to loopback, set `KANKEN_ORIGIN` to your public HTTPS origin, and point the proxy upstream at the published host port. For example, an upstream in an already-managed Caddy configuration could be `reverse_proxy 127.0.0.1:3000`.

## Portainer builds from Git

In a **Docker Standalone** environment, create a stack using **Repository**. Set the repository URL to `https://github.com/hungngocphat01/kanken.git` and the reference to `refs/heads/main`. Configure repository read access if needed. Portainer checks out the source on the deployment server and builds Kanken using the root Dockerfile. Use **Pull and redeploy**, or enable GitOps updates, to rebuild when the repository changes. [Portainer Git stacks](https://docs.portainer.io/user/docker/stacks/add)

## Portainer with Cloudflare Tunnel and Caddy

Use [compose.portainer.yaml](../compose.portainer.yaml) for Linux Docker Standalone, an existing Caddy container using host networking, and an existing **remotely managed** Cloudflare Tunnel. `cloudflared` reaches Caddy on host loopback, and Caddy forwards to the webserver port published on that same loopback.

### 1. Identify the PostgreSQL network and host port

In Portainer, identify the Docker network attached to PostgreSQL and use its exact name as `POSTGRES_NETWORK`. Use a user-defined bridge network so Docker resolves the PostgreSQL container by name or alias. Check the network's **name** in Portainer. Docker's built-in network is named `bridge`, and Docker rejects Compose's service alias on that network. Pick an available host port for Kanken and use it as `KANKEN_PORT`. [Docker bridge networks](https://docs.docker.com/engine/network/drivers/bridge/#differences-between-user-defined-bridges-and-the-default-bridge)

### 2. Add an internal HTTP site to the existing Caddyfile

Replace `kanken.example.com` with your public hostname. Pick an unused port for Caddy's loopback listener, such as `8080`. The example uses `3100` for Kanken's host port. Set the upstream port to the same value as `KANKEN_PORT`. Cloudflare handles public HTTPS, and the explicit HTTP site address keeps this hop free of an automatic HTTPS redirect. Validate and reload the existing Caddy configuration through your normal workflow. [Caddy automatic HTTPS](https://caddyserver.com/docs/automatic-https)

```caddyfile
http://kanken.example.com:8080 {
    bind 127.0.0.1
    reverse_proxy 127.0.0.1:3100
}
```

### 3. Configure the tunnel route

For the tunnel you created, add a published application route for the public hostname. Select **HTTP** as the service type and enter `127.0.0.1:8080` as its address, using the Caddy listener port from step 2. In **Additional application settings → HTTP Settings**, set **HTTP Host Header** to `kanken.example.com` so Caddy matches that site. Save the route. [Cloudflare Tunnel setup](https://developers.cloudflare.com/tunnel/get-started/), [HTTP Host Header](https://developers.cloudflare.com/tunnel/reference/origin-parameters/#httphostheader)

### 4. Deploy the Portainer stack

Use the Git stack settings above and set **Compose path** to `compose.portainer.yaml`. Set these variables in the stack environment:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | URL to the existing PostgreSQL database, using its DNS alias on `POSTGRES_NETWORK`, its container port, and the required TLS options. |
| `KANKEN_ORIGIN` | Public HTTPS origin matching the route, such as `https://kanken.example.com`, without a trailing slash. |
| `KANKEN_PORT` | Host loopback port that Caddy uses as its upstream. Defaults to `3000`. |
| `POSTGRES_NETWORK` | Name of the separate Docker network shared by Kanken and PostgreSQL. Attach the existing PostgreSQL container to this network before deploying. |
| `CLOUDFLARE_TUNNEL_TOKEN` | Token from the existing tunnel. Keep it in Portainer's stack environment. |

The `webserver` service joins `POSTGRES_NETWORK` and publishes its container port `3000` on host loopback. `cloudflared` uses host networking to reach Caddy. Caddy forwards Cloudflare's `CF-Connecting-IP` header, which Kanken uses for login rate limits. Check that `webserver` is healthy, then check the `cloudflared` logs for a connected tunnel. Open the public HTTPS URL and sign in. After upgrading an existing stack, check for a leftover container from the previous `kanken` service and remove it if Portainer kept it.

For a 502, check the tunnel's loopback address against Caddy's listener, then verify that Caddy's upstream port matches `KANKEN_PORT` and `webserver` is healthy. For a redirect loop, check the tunnel service type and the explicit `http://` Caddy site in steps 2–3.

## Operator commands

From the running Kanken container, create an account with `node scripts/account.ts USERNAME`. From the Compose checkout, run `docker compose exec kanken node scripts/account.ts USERNAME`. The password prompt hides input and the command uses the database URL already in the container environment.

The header's **Đổi mật khẩu** link opens the account password form. The learner enters their current password and confirms the new one. Completing the change rotates this browser's session and signs out other sessions. Pending study progress on those devices is available again after signing in with the new password.

## Updates and migration

Add a new numbered SQL file under `db/`; leave applied files intact. The runner takes a PostgreSQL advisory lock, checks checksums and commits each file with its migration record. Re-running the same image is safe. Back up Kanken's schema before an upgrade. After pulling app source updates, run `docker compose up -d --build` to rebuild and apply migrations on startup. For a Portainer Git stack, use **Pull and redeploy** or the configured GitOps update trigger. For a reviewed maintenance rollout, operators can also run `node scripts/migrate.ts` from the new image before switching traffic. Use separate releases for additive schema changes, backfills and column removal. Reverting only the app image requires the old app to still support the current schema.

The browser has no local PostgreSQL. It writes one versioned draft under `kanken.sync.v1.<account UUID>`. The draft has the local progress, base server revision, local edit time and any outstanding write identifier. A successful sync removes the draft. Future client changes must read and migrate older drafts before deleting them, including any pending write. Keep old request formats accepted while existing clients can still send their drafts. Changing PostgreSQL tables alone needs no client migration when the API document shape stays compatible.

The existing anonymous prototype profiles use separate local keys. Account creation does not assign those profiles to users automatically. Before retiring the prototype, export a profile from the browser console with `copy(localStorage.getItem("kanken.v1.1"))` (or use `kanken.v1.2` for profile 2). Save the JSON in a private file. After providing the intended account, import with `docker compose exec -T kanken node scripts/import-progress.ts USERNAME < profile.json`. The import validates the data and refuses to overwrite progress already attached to an account.

An open authenticated tab can continue reviewing while disconnected, then upload on reconnect. Reopening the app presently needs the server. Language, pen, canvas size and preferred answer display stay in the browser. Starting grade, daily budget, review mode and study history belong to the account.
