# Docker, Docker Hub and Portainer

Two workflows move a new version to the server at `192.168.0.253`:

| Workflow | File | What it does |
| --- | --- | --- |
| Publish image | `.github/workflows/docker-publish.yml` | Builds the standalone image and pushes `docker.io/<repo>` to Docker Hub (`latest` on master, plus `sha-<short>` and `v*` tags). |
| Deploy to Portainer | `.github/workflows/deploy-portainer.yml` | Runs after a successful publish (or by hand): calls the Portainer stack webhook, then polls the web until it answers `200` again. |

Local development keeps using `docker-compose.yml` (`docker-compose up --build`), which builds from source. Portainer uses `deploy/portainer-stack.yml`, which only pulls the published image.

## 1. Docker Hub

1. Create the repository `serdjd/vdc-web` (or another name; then set the `DOCKERHUB_REPOSITORY` variable, for example `serdjd/vdc-web`).
2. Create an access token with read/write scope: Docker Hub -> Account settings -> Personal access tokens.
3. Repository secrets:
   - `DOCKERHUB_USERNAME`
   - `DOCKERHUB_TOKEN`

## 2. Repository variables

| Variable | Default | Meaning |
| --- | --- | --- |
| `DOCKERHUB_REPOSITORY` | `serdjd/vdc-web` | Image name without the registry prefix. |
| `WEB_BACKEND_URL` | `http://host.docker.internal:8080` | `BACKEND_URL` baked into the image. See the warning below. |
| `WEB_PUBLIC_URL` | `http://127.0.0.1:3030` | URL the deploy workflow polls for health. On a runner that is not the Portainer host, set it to the host's published address (`http://192.168.0.253:3030`) or to the Tunnel hostname. |
| `DEPLOY_RUNS_ON` | `self-hosted` | Runner label for the deploy job. Set it to `ubuntu-latest` only if Portainer is reachable from GitHub. |
| `PORTAINER_TLS_INSECURE` | unset | `true` makes the webhook call skip certificate verification. Portainer's 9443 serves a Let's Encrypt leaf without the intermediate, so `curl` fails with exit 60 against it. |

### `BACKEND_URL` is baked at build time

`next.config.ts` copies `BACKEND_URL` into `env`, so Next inlines it into the
build. Two consequences:

- Changing the address the container uses for the backend needs a new image
  (`WEB_BACKEND_URL` -> run *Publish image* again), not a stack restart.
- It is the address the **Next server** dials, and every backend call in this
  app is server-side (`src/lib/api/client.ts`, `src/lib/auth/rotation.ts`).
  The browser never calls the backend, so the Tunnel hostname is irrelevant
  here and CORS does not get in the way.

`http://host.docker.internal:8080` works when the backend runs on the same
Docker host and publishes `8080`; the stack sets `extra_hosts: host-gateway`,
which also makes that name resolve on Linux. Any other address
(`http://192.168.0.253:8080`, a service name on a shared network) works too,
as long as the container can reach it.

## 3. Portainer stack

1. Portainer -> Stacks -> Add stack -> name it `vdc`.
2. Web editor: paste `deploy/portainer-stack.yml`. (The repository is private,
   so a Git-based stack would need credentials; the web editor avoids that.)
3. Optional environment variables in the stack: `WEB_IMAGE` to pin a version
   instead of `latest`, `WEB_PORT` to change the published port.
4. Deploy the stack, then open the stack -> Webhooks -> create one and copy its
   URL (`http://192.168.0.253:9000/api/webhooks/<uuid>`).
5. Repository secret: `PORTAINER_WEBHOOK_URL` = that URL.

If Portainer only answers on `9443` with a certificate `curl` cannot verify, set the
variable `PORTAINER_TLS_INSECURE=true`; the deploy log prints when verification was
skipped.

The webhook redeploys the stack and pulls the image again. That is what makes
`latest` move; without a webhook the stack keeps the image it already has.

## 4. The deploy runner

A GitHub-hosted runner cannot reach `192.168.0.253`: it is a private address.
There are two ways out.

### Option A (default): self-hosted runner on the server

A self-hosted runner is a small GitHub agent process you run on a machine in
the same LAN. It dials GitHub **outbound** over HTTPS (no port has to be opened
in your router) and then runs the job locally, so its `curl` reaches Portainer
at `http://192.168.0.253:9000` and the published web port on `127.0.0.1:3030`.
It also gives the workflow `docker` access, which the last step uses to report
the container state and image id.

Register it from GitHub: Settings -> Actions -> Runners -> New self-hosted
runner (that page prints the exact current download and `./config.sh` command
for your architecture).

Or run it as a container on the server, which survives reboots:

```bash
docker run -d --name gh-runner --restart unless-stopped \
  -e REPO_URL="https://github.com/Serdjd/vdc_react" \
  -e RUNNER_TOKEN="<token from New self-hosted runner>" \
  -e RUNNER_NAME="vdc-runner" \
  -e RUNNER_LABELS="self-hosted,linux,x64,vdc" \
  -v /var/run/docker.sock:/var/run/docker.sock \
  myoung34/github-runner:latest
```

The socket mount is what lets the workflow call `docker inspect`; drop it if
you prefer and that step degrades to a skip. If several self-hosted runners
live in the LAN, set the `DEPLOY_RUNS_ON` variable to a label that is unique to
this deployment (`vdc`) so the job does not land on another repository's
runner.

### Option B: expose Portainer and use `ubuntu-latest`

Put Portainer behind its own Cloudflare Tunnel (with Cloudflare Access in front
of it), set `PORTAINER_WEBHOOK_URL` to the public hostname and
`DEPLOY_RUNS_ON` to `ubuntu-latest`. Fewer moving parts on your machine, at the
cost of exposing the Portainer UI and API to the internet.

The webhook carries no credentials, so anything that can reach the URL can
redeploy the stack. Keep it behind Access or on the LAN.

## 5. Cloudflare Tunnel for the web

`deploy/cloudflared.yml` runs a Tunnel container as its own stack. Create the
tunnel in Cloudflare Zero Trust, copy its token into the stack environment as
`CLOUDFLARE_TUNNEL_TOKEN`, and add the public hostname with service URL
`http://host.docker.internal:3030` (the port published by the web stack).

Then:

- Set `WEB_PUBLIC_URL` to `https://<hostname>` so the deploy workflow verifies
  the public entry point instead of the local port.
- Tell the backend to advertise that same hostname: its
  `SPRING_APP_WEB_BASE` builds the invitation link, which otherwise points at
  `http://localhost:3030`.

Session cookies are `secure` when `NODE_ENV=production`, so they need the
HTTPS entry point the Tunnel provides.

## 6. Releasing

1. Push to `master` (or a `v*` tag): *Publish image* builds and pushes.
2. *Deploy to Portainer* runs right after, calls the webhook and waits for the
   web to answer again.
3. Both workflows also accept `workflow_dispatch` for a manual run.

Accepted webhook is not proof of a deployment: the webhook returns as soon as
Portainer accepts it, which is why the workflow polls the web and fails when it
never comes back. When the deploy job runs with `docker` available, the last
step prints the container's health and image id for the record.
