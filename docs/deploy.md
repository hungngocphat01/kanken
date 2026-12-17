# NAS deployment

Use the existing Docker network that Caddy can reach. The stack runs Kanken alone. It receives the NAS PostgreSQL connection URL in `DATABASE_URL`, with its TLS configuration in the URL. Use a role scoped to Kanken and give it ownership of the `kanken` schema. To verify the server identity, use a trusted CA and the database hostname on the certificate. Supply a CA path in the URL and mount the file if the NAS uses a private CA.

## Portainer and Caddy

1. Build and publish an immutable image for the NAS architecture. For example, for an ARM64 NAS, run `docker buildx build --platform linux/arm64 -t REGISTRY/kanken:VERSION --push .`. Use `linux/amd64` for an x86-64 NAS. Build from a checkout containing `static/catalog.json`. Generate it from the supplied dictionaries with `npm run catalog` when needed.
2. Paste [compose.yaml](../compose.yaml) into the Portainer stack. Set `KANKEN_IMAGE`, `KANKEN_ORIGIN` (the public HTTPS origin with no trailing slash), `CADDY_NETWORK` (the existing external Docker network used by Caddy) and `DATABASE_URL`. Keep the URL out of Git and logs.
3. Run the migration using that release image and URL. The app process can start before migration. The health endpoint reports unavailable until the database responds and the initial migration is present.
4. Create each account through the CLI. Open the public HTTPS URL and sign in with its username and password.

Example Caddy configuration when Caddy runs on the same Docker network:

```caddyfile
kanken.example.com {
    reverse_proxy kanken:3000
}
```

The production stack publishes no host port. Caddy handles the public certificate. If Caddy runs on the NAS host instead of Docker, use a loopback-only published port and point Caddy at that port. Match `KANKEN_ORIGIN` to the public site as SvelteKit validates requests against it. The stack uses the client address forwarded by Caddy for login rate limits. Keep the app service reachable only through the trusted proxy network.

## Operator commands

Run these from a shell with access to the stack. The commands use the environment already set in the container.

```sh
docker compose exec -T kanken node scripts/migrate.ts
docker compose exec kanken node scripts/account.ts USERNAME
```

In the Portainer console for the running **Kanken** container, run `node scripts/account.ts USERNAME`. The script prompts for a password without echo and uses the same `DATABASE_URL` environment as the running Node server. Accounts require at least 12 password characters. For automation, pipe the password over standard input with `docker compose exec -T kanken`.

The header's **Đổi mật khẩu** link opens the account password form. The learner enters their current password and confirms the new one. Completing the change rotates this browser's session and signs out other sessions. Pending study progress on those devices is available again after signing in with the new password.

## Updates and migration

Add a new numbered SQL file under `db/`; leave applied files intact. The runner takes a PostgreSQL advisory lock, checks checksums and commits each file with its migration record. Re-running the same image is safe. Back up Kanken's schema before an upgrade. For changes compatible with the running app, run migrations from the new image before switching traffic. Use separate releases for additive schema changes, backfills and column removal. Reverting only the app image requires the old app to still support the current schema.

The browser has no local PostgreSQL. It writes one versioned draft under `kanken.sync.v1.<account UUID>`. The draft has the local progress, base server revision, local edit time and any outstanding write identifier. A successful sync removes the draft. Future client changes must read and migrate older drafts before deleting them, including any pending write. Keep old request formats accepted while existing clients can still send their drafts. Changing PostgreSQL tables alone needs no client migration when the API document shape stays compatible.

The existing anonymous prototype profiles use separate local keys. Account creation does not assign those profiles to users automatically. Before retiring the prototype, export a profile from the browser console with `copy(localStorage.getItem("kanken.v1.1"))` (or use `kanken.v1.2` for profile 2). Save the JSON in a private file. After providing the intended account, import with `docker compose exec -T kanken node scripts/import-progress.ts USERNAME < profile.json`. The import validates the data and refuses to overwrite progress already attached to an account.

An open authenticated tab can continue reviewing while disconnected, then upload on reconnect. Reopening the app presently needs the server. Language, pen, canvas size and preferred answer display stay in the browser. Starting grade, daily budget, review mode and study history belong to the account.
