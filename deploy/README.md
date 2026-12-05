# Deploying ClaimBack

ClaimBack runs the same code in three places:

| Target | Entry point | Load balancing / proxy | Used for |
|---|---|---|---|
| **Vercel** (live) | Vercel edge → `proxy.ts` gateway → functions | Vercel | https://claimback-plum.vercel.app |
| **docker-compose** | nginx :8080 → 3 app replicas | nginx `least_conn` | local production stack |
| **Kubernetes** | Gateway API → Service → pods | Service + HPA | any cluster |

```
                    ┌──────────── rate limit #1 (per IP) · TLS · gzip · static cache
 browser ──HTTPS──▶ │ reverse proxy: nginx / Gateway API / Vercel edge
                    └──────┬─────────────────────────────── load balancing (least_conn / Service)
                           ▼
        ┌─ replica 1 ─┐ ┌─ replica 2 ─┐ ┌─ replica 3 ─┐   (found by Docker DNS / cluster DNS)
        │ proxy.ts  = API gateway: routes, 405/413, /api/v1, request id, rate limit #2 (per IP)
        │ handlers  = auth, ownership, rate limit #3 (per user, Postgres)
        │ breakers  = Gemini ⟂ open → 503 busy / template text;  embed ⟂ open → local model
        │ caches    = embeddings, sample views, model list, health (LRU + TTL, single-flight)
        └──────┬──────┘
               ▼  service registry (lib/services.ts: SERVICE_<NAME>_URL or derived)
   Supabase (Postgres + pgvector, Storage, Auth, embed function) · Gemini API
```

## docker-compose (local production stack)

```bash
docker compose --env-file .env.local up --build -d
open http://localhost:8080
curl -s localhost:8080/api/health | jq '.instance'      # repeat: different replicas answer
docker compose --env-file .env.local up -d --scale app=5   # nginx picks up the new replicas within 10 s
docker compose logs -f nginx                             # JSON lines with "up": the replica that served it
```

The image is built with `SELF_HOST_HTTP=1` so the CSP doesn't force HTTPS on `localhost`. For a real server,
put TLS in front (or terminate it in nginx) and build without that flag.

## Kubernetes

Needs a cluster with a [Gateway API](https://gateway-api.sigs.k8s.io/) controller (the manifests use
`gatewayClassName: eg`, Envoy Gateway; change it to yours) and metrics-server for the HPA.

```bash
cp deploy/k8s/secrets.env.example deploy/k8s/secrets.env    # fill in; git-ignored
# set the hostname in deploy/k8s/gateway.yaml and create the TLS secret "claimback-tls" (e.g. cert-manager)
kubectl apply -k deploy/k8s
kubectl -n claimback rollout status deploy/claimback
kubectl -n claimback get hpa,pdb,pods -o wide
```

What's in `deploy/k8s/`:

- **deployment.yaml**: 3 replicas, rolling update with `maxUnavailable: 0`, startup/liveness/readiness probes on
  `/api/health/live` and `/api/health/ready`, a `preStop` pause so the Gateway drains a pod before it stops,
  330 s grace for in-flight analyses, non-root and read-only filesystem, spread across zones and nodes.
- **service.yaml**: `claimback` (ClusterIP, load-balanced) and `claimback-pods` (headless, every ready pod IP).
- **hpa.yaml**: 3–12 replicas on CPU 70% / memory 80%, slow scale-down.
- **pdb.yaml**: at least 2 replicas stay up during node drains.
- **gateway.yaml**: HTTPS listener, HTTP→HTTPS redirect, `/api/v1` → `/api` rewrite, 330 s timeout for the analysis stream.
- **networkpolicy.yaml**: ingress only from the Gateway namespace; egress only DNS and HTTPS.
- **cronjob.yaml**: the daily cleanup, calling the app by its cluster DNS name.
- **configmap.yaml**: non-secret settings and service-discovery overrides (`SERVICE_<NAME>_URL`).

The image is `ghcr.io/roshan-ds-tech/claimback`, pushed by CI on every commit to `main` (tags `latest` and the
commit SHA). Pin a SHA for production: `kustomize edit set image claimback=ghcr.io/roshan-ds-tech/claimback:<sha>`.

## CI/CD (`.github/workflows/ci.yml`)

| Job | Runs on | Does |
|---|---|---|
| verify | every push and PR | `npm ci`, lint, typecheck, tests, production build |
| docker | after verify | builds the image, runs it read-only and checks `/api/health/live`, `/`, and the gateway's `405`; `nginx -t`; on `main` pushes to GHCR |
| kubernetes | every push and PR | renders `deploy/k8s` with kustomize and validates it with kubeconform |
| deploy | `main` only, after all three | `vercel build` + `vercel deploy --prebuilt --prod`, then waits for `/api/health/ready` |

One-time setup in GitHub → Settings:

- **Variables → Actions**: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (public values; they are
  baked into the browser bundle).
- **Secrets → Actions**: `VERCEL_TOKEN` (vercel.com/account/tokens), `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`
  (from `.vercel/project.json`). Without `VERCEL_TOKEN` the deploy step is skipped with a notice.
