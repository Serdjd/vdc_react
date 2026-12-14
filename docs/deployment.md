# Docker, Docker Hub and Portainer

Two workflows move a new version to the server at `192.168.0.253`:

| Workflow | File | What it does |
| --- | --- | --- |
| Publish image | `.github/workflows/docker-publish.yml` | Builds the standalone image and pushes `docker.io/<repo>` to Docker Hub (`latest` on master, plus `sha-<short>` and `v*` tags). |
| Deploy to Portainer | `.github/workflows/deploy-portainer.yml` | Runs after a successful publish (or by hand): updates the Portainer stack through its API with `deploy/portainer-stack.yml`, then polls the web until it answers `200` again. |

Local development keeps using `docker-compose.yml` (`docker-compose up --build`), which builds from source. Portainer runs `deploy/portainer-stack.yml`, which only pulls the published image.

## 1. Docker Hub

1. Create the repository `serdjd/vdc-web` (or another name; then set the `DOCKERHUB_REPOSITORY` variable).
2. Create an access token with read/write scope: Docker Hub -> Account settings -> Personal access tokens.
3. Repository secrets: `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`.

## 2. Secrets and variables

Secrets:

| Secret | Used by | Meaning |
| --- | --- | --- |
| `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN` | Publish image | Docker Hub credentials. |
| `PORTAINER_API_TOKEN` | Deploy to Portainer | Portainer API token (My account -> Access tokens) allowed to update the stack. |
| `CLOUDFLARE_TUNNEL_TOKEN` | Deploy to Portainer | Tunnel token, sent as the stack variable `CLOUDFLARE_TUNNEL_TOKEN` on every stack update. |

Variables:

| Variable | Default | Meaning |
| --- | --- | --- |
| `DOCKERHUB_REPOSITORY` | `serdjd/vdc-web` | Image name without the registry prefix. |
| `WEB_BACKEND_URL` | `http://host.docker.internal:8080` | `BACKEND_URL` baked into the image. See the warning below. |
| `WEB_PUBLIC_URL` | `http://127.0.0.1:3030` | URL the deploy workflow polls for health. On a runner that is not the Portainer host, the host's published address (`http://192.168.0.253:3030`) or the Tunnel hostname. |
| `PORTAINER_URL` | `https://192.168.0.253:9443` | Portainer base URL, no trailing slash. |
| `PORTAINER_STACK_ID` | `96` | Stack id (`vdc-web`). |
| `PORTAINER_ENDPOINT_ID` | `2` | Environment id (`local`). |
| `PORTAINER_TLS_INSECURE` | unset | `true` makes the API call skip certificate verification: Portainer's 9443 serves a Let's Encrypt leaf without the intermediate, so `curl` fails with exit 60 against it. |
| `DEPLOY_RUNS_ON` | `self-hosted` | Runner label for the deploy job. Set it to `ubuntu-latest` only if Portainer is reachable from GitHub Labels. |

### `BACKEND_URL` is baked at build time

`next.config.ts` copies `BACKEND_URL` into `env`, so Next inlines it into the build:

- Changing the address the container uses for the backend needs a new image (`WEB_BACKEND_URL` -> run *Publish image* again), not a stack restart.
- It is the address the **Next server** dials, and every backend call in this app is server-side (`src/lib/api/client.ts`, `src/lib/auth/rotation.ts`). The browser never calls the backend, so the Tunnel hostname is irrelevant here and CORS does not get in the way.

`http://host.docker.internal:8080` works when the backend runs on the same Docker host and publishes `8080`; the stack sets `extra_hosts: host-gateway`, which also makes that name resolve on Linux.

## 3. Portainer stack

The stack is `vdc-web` (id 96) on endpoint 2, with two services:

- `app`: `docker.io/serdjd/vdc-web:latest` as container `vdc-web`, publishing `${WEB_PORT:-3030}:3030`, with a healthcheck on `/es/login`.
- `cloudflared`: the Cloudflare Tunnel, reading `TUNNEL_TOKEN` from the stack variable `CLOUDFLARE_TUNNEL_TOKEN`.

`deploy/portainer-stack.yml` is the source of truth: the deploy workflow sends it to `PUT /api/stacks/96?endpointId=2` on every publish, with `repullImageAndRedeploy`. The tunnel token is the only value that lives outside the file.

Portainer CE has no webhook for compose stacks that are not deployed from Git
(`POST /api/stacks/webhooks/{id}` only resolves Git stacks), which is why the
deploy uses the API token instead. The repository is private, so a Git-based
stack would also need credentials.

The API call returns as soon as Portainer accepts the update and deploys in the
background, which is why the workflow then polls the web until it answers `200`.

## 4. The deploy runner

A GitHub-hosted runner cannot reach `192.168.0.253`: it is a private address.

### Option A (default): self-hosted runner in the LAN

A self-hosted runner is a small GitHub agent you run on a machine in the same
LAN. It dials GitHub **outbound** over HTTPS (no port has to be opened in your
router) and runs the job locally, so its `curl` reaches Portainer at
`https://192.168.0.253:9443` and the published web port.

Register it from GitHub: Settings -> Actions -> Runners -> New self-hosted
runner (that page prints the exact current download and `./config.sh` command
for your architecture). A runner registered to this repository needs no extra
label: the job asks for `self-hosted`. If other repositories share the machine,
give this one a label and set `DEPLOY_RUNS_ON` to it.

### Option B: expose Portainer and use `ubuntu-latest`

Put Portainer behind its own Cloudflare Tunnel (with Cloudflare Access in front)
and set `PORTAINER_URL` to that hostname plus `DEPLOY_RUNS_ON=ubuntu-latest`.
Fewer moving parts on the machine, at the cost of exposing Portainer to the
internet with an admin token in the pipeline.

## 5. Cloudflare Tunnel settings

The Tunnel ingress rules live in Cloudflare Zero Trust (Networks -> Tunnels ->
Public hostname), not in the repository. The public hostname points at the port
the stack publishes:

```
Public hostname: banda.example.com
Service:         http://app:3030        (same compose network)
             or  http://host.docker.internal:3030
```

Then:

- Set `WEB_PUBLIC_URL` to `https://<hostname>` so the deploy workflow verifies
  the public entry point instead of the local port.
- Tell the backend to advertise that same hostname: its `SPRING_APP_WEB_BASE`
  builds the invitation link, which otherwise points at `http://localhost:3030`.

Session cookies are `secure` when `NODE_ENV=production`, so the login needs the
HTTPS entry point the Tunnel provides.

## 6. Releasing

1. Push to `master` (or a `v*` tag): *Publish image* builds and pushes.
2. *Deploy to Portainer* runs right after, updates the stack and waits for the
   web to answer again.
3. Both workflows also accept `workflow_dispatch` for a manual run.

When the deploy job runs where `docker` is available, the last step prints the
container's health and image id for the record.
