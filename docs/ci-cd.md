# XMarket CI/CD

The GitHub Actions pipeline is `.github/workflows/ci.yml`. It runs after a Git push or pull request, and can also be started from the Actions tab. Saving a file locally does not push it to GitHub or deploy it.

## What runs automatically

1. Install locked dependencies, generate Prisma Client and migrate an isolated PostgreSQL database.
2. Run lint, unit/API/database tests, production smoke checks, deployment regression tests, a dependency audit and Chromium browser scenarios. Browser failures retain reports for seven days.
3. Build the Linux Docker image, apply migrations from that image, start it against PostgreSQL and check the actual website/API. Start the alert worker against Redis and verify that it registers the recurring alert schedule.
4. On a successful push to the repository's default branch, when `CD_ENABLED=true`, build the production image with your public Firebase settings and publish it to GitHub Container Registry. Releases use the immutable image digest, with the Git commit as a tag.
5. Deploy that image over SSH to your Linux server, validate the production environment, apply database migrations, restart the web app and worker, and check readiness and the public website.

Pull requests never publish images or deploy. Failed validation or container checks block publishing and deployment. Production deployments are serialized. GitHub records the deployment result and image reference in the Actions run summary. Workflow actions are pinned to verified commits; Dependabot proposes GitHub Actions updates weekly.

GitHub's [Docker publishing guide](https://docs.github.com/en/actions/tutorials/publish-packages/publish-docker-images) documents the registry flow. [Deployment environments and concurrency](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/control-deployments) describe the deployment controls used here.

## Connect the repository once

Create a GitHub repository for XMarket or use an existing empty repository. From the project folder, after reviewing the files to commit:

```powershell
git add .
git commit -m "Prepare XMarket with CI/CD"
git branch -M main
git remote add origin https://github.com/YOUR_ACCOUNT/xmarket.git
git push -u origin main
```

If an origin already exists, use that repository rather than adding another. The workflow follows the actual default branch, so it also supports a repository whose default is `master`. For an existing repository with commits, integrate the project on a branch and open a pull request instead of overwriting history.

The supplied ignore files exclude local environment files, database files, dependencies, build output and Firebase service-account filenames. Verify that your own credential file is ignored before the initial commit. Never commit `.env`, `.env.production`, private keys or service-account JSON.

CI needs no real market, AI or Firebase credentials. Its databases, fixture Firebase identifiers and browser data are only for tests. Production publishing and deployment stay skipped until the production connection below is configured.

## Prepare the deployment server once

Use a Linux x86-64 server with Docker Engine, Docker Compose v2 supporting `--wait`, Bash, `curl` and `flock`. The selected deployment user must have Docker access and write access to the deployment directory, for example `/opt/xmarket`. Configure DNS and ports 80/443 as described in [Production deployment](production-deployment.md). This pipeline does not create a hosting account, provision a paid server or change DNS automatically.

Put the completed `.env.production` in that directory with restricted permissions. It stays on the server; CI uploads only Compose/Caddy configuration and the deployment script. Set the correct public domain, new production secrets, market/AI credentials and Firebase Admin credentials. Supply Admin credentials as environment fields; if you use a service-account file instead, add an explicit container mount. The existing Windows credential path cannot be used on a Linux server.

Authorize the production hostname in Firebase Authentication and test real sign-in. The included proxy handles HTTPS. Production database and Redis ports remain private. Keep `ENABLE_API_DOCS=false` for the public deployment because the smoke check expects developer documentation to be hidden.

## Add GitHub configuration once

In **Settings → Secrets and variables → Actions → Variables**, add these repository variables:

| Variable                    | Value                                                     |
| --------------------------- | --------------------------------------------------------- |
| `VITE_FIREBASE_API_KEY`     | Your public Firebase web API key                          |
| `VITE_FIREBASE_AUTH_DOMAIN` | Your Firebase web auth domain                             |
| `VITE_FIREBASE_PROJECT_ID`  | Your Firebase project ID                                  |
| `VITE_FIREBASE_APP_ID`      | Your Firebase web application ID                          |
| `APP_ORIGIN`                | Your exact HTTPS origin, without a path or trailing slash |
| `DEPLOY_HOST`               | Deployment server hostname or IPv4 address                |
| `DEPLOY_USER`               | Linux deployment username                                 |
| `DEPLOY_PORT`               | SSH port; defaults to `22`                                |
| `DEPLOY_PATH`               | Deployment directory; defaults to `/opt/xmarket`          |
| `CD_ENABLED`                | Set to `true` after the server and secrets are ready      |

Keep the Firebase build variables consistent with the server's Firebase project and `.env.production`. They identify the public web app; server keys such as `GEMINI_API_KEY`, `FINNHUB_API_KEY` and `FIREBASE_PRIVATE_KEY` belong only in the server environment.

Create the GitHub environment **production** in **Settings → Environments**. In its secrets, add:

| Secret               | Value                                                                                                                           |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `DEPLOY_SSH_KEY`     | Dedicated deployment private key whose public key is installed for `DEPLOY_USER`                                                |
| `DEPLOY_KNOWN_HOSTS` | The server's SSH host-key entry, verified against its trusted fingerprint; include `[hostname]:port` for a nonstandard SSH port |

Enter these secrets directly in GitHub's secret forms. The workflow uses strict host verification. It uses GitHub's short-lived token to pull the repository's package and removes its temporary registry credentials afterward; no personal access token is required for this flow.

The workflow requests package write access only to publish and package read access to deploy. If your organization restricts GitHub Actions package access, grant the repository access to its GHCR package. For unattended deployment, leave required reviewers unset on the production environment; if you choose reviewers, GitHub will wait for their approval. Requiring **Test and validate** and **Build and test Linux container** in branch protection is useful when changes must pass CI before merging.

After configuring the connection, push a change to the default branch or run **XMarket CI/CD → Run workflow** on that branch. Future default-branch pushes automatically repeat the complete process.

## Failed releases and rollback

A failed migration stops the release before replacing the running application. If the new application fails its container/public health checks, the deploy script attempts to restore the last successfully deployed application image and leaves the pipeline failed so the unsuccessful release remains visible. Its immutable reference is stored on the server in `.deployed-image`. The first release has no previous application image to restore.

The pipeline does not reverse database migrations or delete volumes. Use backwards-compatible migrations and maintain database backups; restoring an application image cannot repair an incompatible database schema change. If rollback itself fails, the failed job reports that it needs investigation.

To redeploy a recorded known-good digest manually, from the server deployment directory after registry authentication:

```bash
bash scripts/deploy-production.sh ghcr.io/YOUR_ACCOUNT/xmarket@sha256:YOUR_DIGEST https://YOUR_DOMAIN
```

Use the actual lowercase image name and 64-character digest from the successful run summary. This reruns forward migration deployment for that image; it does not undo newer migrations. Keep old images available for recovery and use a database restore plan for incompatible schema changes.

## Check locally

```powershell
npm.cmd run test:deployment
npm.cmd run verify
npm.cmd run test:production
$env:XMARKET_E2E_ISOLATED='true'
npm.cmd run test:e2e
```

`test:deployment` validates SSH inputs, HTTP smoke checks, deployment ordering, migration failures and application rollback using mocked Docker/curl commands. On Windows it needs Git Bash; set `XMARKET_BASH` if installed outside the standard location. These tests do not prove that a real remote host, registry or certificate works. Actual container and remote checks run in GitHub after the repository is connected.
