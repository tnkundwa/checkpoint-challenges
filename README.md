# Project 1 – CI/CD, Security and Observability

## 1. Getting familiar with the starter project

Before starting the challenges, take some time to understand what is already available in the project.

The starter project already includes the following:

| Component                           | Description                                                                                                                          |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `src/app.ts`, `src/server.ts`       | Express API with `/health`, `/api/quotes`, `/api/quotes/random`, `/api/slow` (0.5–2 seconds), and `/api/error` (always returns 400). |
| `src/app.test.ts`                   | Five existing tests using Vitest and Supertest. All tests are passing.                                                               |
| `eslint.config.js`, `tsconfig.json` | ESLint and TypeScript configuration.                                                                                                 |
| `Dockerfile`                        | Multi-stage Docker build that compiles TypeScript and runs the compiled JavaScript.                                                  |
| `site/`                             | A static web page with a button that retrieves a random quote from the API.                                                          |
| `docker-compose.yml`                | Starts the API and an empty Grafana instance.                                                                                        |
| `observability/`                    | Empty directories reserved for Prometheus and Grafana configuration.                                                                 |
| `.github/workflows/ci.yml`          | An existing GitHub Actions workflow that already runs linting and tests on every push and pull request.                              |

### Run the project locally

Make sure you have Node.js 22 or newer installed.

Start by installing the dependencies and checking that everything works:

```bash
npm ci
npm run lint && npm test && npm run build
npm run dev
```

The API should be available at:

`http://localhost:4000/health`

Make sure you understand the existing project structure before moving on to the challenges.

## Challenge 1: Extend the CI workflow

The project already has a GitHub Actions workflow that runs linting and tests. Your task is to extend it so that the application is also built and the Docker image is created automatically.

### Tasks

**1. Understand the existing workflow**

- Open `.github/workflows/ci.yml`.
- Review the existing jobs and understand how they work.
- Identify where the new build job should fit into the workflow.

**2. Add a build job**

Create a new `build` job with the following responsibilities:

- Make sure it runs only after the `test` job has completed successfully (`needs: test`).
- Run `npm run build`.
- Build the Docker image.
- Upload the `site/` directory as a GitHub Actions workflow artifact.

**3. Add dependency caching**

Configure the workflow to cache npm dependencies to avoid downloading them every time the workflow runs.

_Hint: The `actions/setup-node` action already supports dependency caching through its `cache` option._

**4. Protect the main branch**

Configure branch protection rules on GitHub to prevent changes from being merged into `main` without passing the required checks.

Follow these steps:

1. Open your GitHub repository.
2. Go to **Settings → Rules → Rulesets → New ruleset → New branch ruleset**.

   Alternatively, use **Settings → Branches → Add branch protection rule** if that option is available.

3. Name the ruleset `protect-main`.
4. Set Enforcement to `Active`.
5. Target the default branch (`main`).
6. Enable **Require a pull request before merging**.
7. Enable **Require status checks to pass**.
8. Add the following required status checks:
   - `lint`
   - `test`
   - `build`
9. If the checks do not appear in the search box, make sure they have run recently.
10. Leave the bypass list empty. This ensures that even you cannot bypass the required checks.
11. Save your configuration.

**5. Verify branch protection**

You need to demonstrate that the branch protection rules actually work.

- Create another pull request that introduces a failing test.
- Confirm that the workflow fails and GitHub prevents the pull request from being merged.
- Fix the test in a new commit.
- Push the changes and confirm that all checks pass.
- Save a screenshot showing the blocked pull request and add it to `docs/`.

**Expected result**

Your CI workflow should run linting, tests, and the build automatically. The `main` branch should also be protected against pull requests that fail the required checks.

## Challenge 2: Add security scanning to the CI pipeline

In this challenge, you will introduce automated security checks into the project.

The goal is to detect exposed secrets, potentially dangerous code, and vulnerabilities in your Docker image before changes are merged.

### Tasks

**1. Create a security workflow**

Create a new file:

`.github/workflows/security.yml`

Configure it to run on:

- Pull requests.
- Pushes to the `main` branch.

The workflow must contain three independent jobs.

**Job 1: GitLeaks – Secret detection**

Configure GitLeaks to:

- Scan the repository, including its complete Git history.
- Use `fetch-depth: 0` when checking out the repository.
- Fail the workflow whenever a secret is detected.

**Job 2: Semgrep – Static application security testing (SAST)**

Configure Semgrep to scan the `src/` directory.

Semgrep will be used to identify potentially dangerous patterns in your TypeScript code. It serves a similar purpose to Bandit, which is commonly used for Python projects.

Requirements:

- Scan the `src/` directory.
- Fail the job when error-level findings are detected.
- Generate and upload the scan report as a workflow artifact.

**Job 3: Docker Scout – Container image scanning**

Configure Docker Scout to scan your Docker image.

Requirements:

- Build the Docker image before scanning it.
- Fail the job when critical or high-severity vulnerabilities with available fixes are detected.
- Generate and upload the scan report.
- Configure Docker Hub authentication using GitHub secrets.

You will need to add your Docker Hub username and access token to your repository's GitHub secrets.

### 2. Test the security scanners

Once the workflow is ready, you need to prove that each scanner can detect a security issue.

Do not simply configure the tools and assume they work. Introduce controlled security problems on temporary branches, observe the failures, and then fix them.

**Test 1: GitLeaks – Detect an exposed secret**

Create a new branch and introduce a fake secret.

Create the file:

`src/config.ts`

Add the following code:

```ts
// FAKE value
export const apiKey = 'x9Kd82LmQ4vTz7RbN3cYw5HpJ6sGfA1e'
```

Then:

1. Commit and push the changes.
2. Open a pull request.
3. Check the GitHub Actions results.
4. Confirm that the `gitleaks` job fails.

Now try to fix the problem by simply deleting `src/config.ts` and pushing another commit.

Observe what happens.

**Important:** GitLeaks should still detect the secret because it remains in the earlier commit in your branch's Git history. Deleting a file in a later commit does not remove its previous contents from Git history.

Your task is to understand why this happens and resolve the issue properly.

**Test 2: Semgrep – Detect unsafe TypeScript code**

First, return to `main` and pull the latest changes.

Create a new branch called:

`test-semgrep`

Create the file:

`src/unsafe.ts`

Add the following code:

```ts
import { exec } from 'node:child_process'
import type { Request, Response } from 'express'

export function runUserCode(req: Request, res: Response) {
  const result = eval(String(req.query.code))
  res.json({ result })
}

export function pingHost(req: Request, res: Response) {
  exec(`ping -c 1 ${req.query.host}`, (err, stdout) => {
    res.send(stdout)
  })
}
```

Then:

1. Commit and push the changes.
2. Open a pull request.
3. Check the results of the GitHub Actions workflow.

Your existing `lint`, `test`, and `build` jobs should remain green because the code is valid TypeScript.

However, the Semgrep scan should detect the unsafe code.

**Checkpoint: SAST failure**

Confirm that:

- The `sast` job fails.
- The scan identifies the `eval` call in `src/unsafe.ts`.
- The scan identifies the use of request input in the `exec` command.

Save the workflow run link and a screenshot showing the findings.

Once you have confirmed that the scanner works, remove the unsafe code, commit the changes, and push again.

**Test 3: Docker Scout – Detect vulnerable dependencies**

Introduce an outdated dependency with known high-severity vulnerabilities.

For example, install:

```bash
npm install lodash@4.17.15
```

Commit the changes and allow the security workflow to run.

Check whether Docker Scout detects the vulnerabilities in the resulting image.

Observe the scan results and confirm that the configured security policy behaves as expected.

**Expected result**

You should have three working security scanners:

- GitLeaks detects exposed secrets.
- Semgrep detects unsafe code patterns.
- Docker Scout detects vulnerable dependencies in your Docker image.

You should also have evidence showing that each scanner can identify a deliberately introduced security issue.

## Challenge 3: Implement application observability

The API already provides two useful endpoints for testing application behaviour:

- `/api/slow` introduces delays between 0.5 and 2 seconds.
- `/api/error` always returns an HTTP 400 response.

You will use these endpoints to generate traffic, simulate failures, and observe how the application behaves.

Your task is to build an observability setup that allows you to monitor the application through logs, metrics, dashboards, and alerts.

### 1. Implement structured logging

Replace the existing `console.log` calls with structured JSON logging.

Each incoming request should produce one JSON log line written to standard output.

Every log entry must contain at least:

- `timestamp`: When the request was received or processed.
- `level`: Log severity.
- `route`: The requested API route.
- `status`: HTTP response status code.
- `duration`: Request processing time in milliseconds.

You can use a logging library such as `pino` or implement a small Express middleware yourself.

Make sure that:

- Successful requests are logged appropriately.
- Requests to `/api/error` are logged at the `error` level.
- Each request produces a valid JSON log entry.

**Testing:** Add a test that makes an API request and verifies that the application produces a valid JSON log line.

### 2. Collect application metrics with Prometheus

Add `prom-client` to the project and expose a new endpoint:

`GET /metrics`

The endpoint should expose at least two metrics:

**Request counter**

Track the total number of requests.

Use the following labels:

- `route`
- `status`

**Request-duration histogram**

Measure how long requests take to complete.

Next, extend `docker-compose.yml` by adding:

- Prometheus.
- `node_exporter`.

Configure Prometheus using:

`observability/prometheus/prometheus.yml`

The configuration must include two scrape jobs:

- One for the application.
- One for `node_exporter`.

Start your services and open the Prometheus targets page.

**Checkpoint:** Both targets must show `UP`.

### 3. Collect application logs with Loki

Now that the application produces structured logs, configure a centralized log collection system.

Add the following services to `docker-compose.yml`:

- Loki, to store and query application logs.
- A log collector, using Grafana Alloy or Promtail (depending on which one is used in your course material).

Configure the log collector to read the API container's logs and forward them to Loki.

Once everything is running, verify that the application logs are available in Loki.

### 4. Configure Grafana dashboards

You already have an empty Grafana instance. Your task is to turn it into a monitoring dashboard for the application.

**Configure the data sources**

Create the following configuration directory:

`observability/grafana/provisioning/datasources/`

Provision both data sources through configuration files:

- Prometheus.
- Loki.

Grafana should automatically load these data sources when it starts.

**Create and provision a dashboard**

Build a Grafana dashboard that displays the application's health and performance.

The dashboard must contain at least four panels:

| Panel                   | What it should show                                                        |
| ----------------------- | -------------------------------------------------------------------------- |
| Request rate per route  | Number of requests over time, grouped by route. Use PromQL.                |
| Error rate              | Percentage of 5xx responses. Use PromQL.                                   |
| 95th-percentile latency | Request latency at the 95th percentile, using the Prometheus histogram.    |
| Error logs              | Application log entries containing only `error`-level messages. Use LogQL. |

Once the dashboard is ready:

1. Export it as JSON.
2. Save the JSON file under `observability/grafana/provisioning/dashboards/`.
3. Configure Grafana to provision the dashboard automatically.

**Important:** Test the provisioning process by running:

```bash
docker compose down -v
docker compose up
```

After Grafana starts, your dashboard must already be available. You should not need to manually import it or click through the configuration.

### 5. Configure an alert

Create a Grafana alert rule to detect an increase in application errors.

The alert should trigger when the 5xx error rate remains above a threshold of your choice for one minute.

Make sure the alert is configured correctly and that you understand:

- The condition that triggers the alert.
- The threshold you selected.
- The evaluation period.
- When the alert changes its state.

### 6. Generate traffic and investigate an incident

Now that your monitoring setup is ready, simulate application traffic and investigate how the system responds.

Create a script:

`scripts/traffic.sh`

Alternatively, you can write the script in TypeScript.

The script should:

1. Send normal requests to the API.
2. Generate bursts of traffic against `/api/slow`.
3. Generate bursts of failing requests against `/api/error`.

Run the script while monitoring your Grafana dashboard.

Observe:

- How the request rate changes.
- How the application latency changes.
- How the error rate increases.
- How the logs appear in Grafana.
- Whether the configured alert is triggered.

Once you have completed the investigation, save a screenshot of your dashboard and add it to `docs/`.

### 7. Add a smoke test to the CI workflow

Finally, extend `.github/workflows/ci.yml` with a new job called `smoke-test`.

This job should verify that the application and its monitoring services can start and respond correctly.

The job must:

1. Start the services using:

   ```bash
   docker compose up -d --build
   ```

2. Wait until the API is ready.
3. Verify that `/health` returns HTTP 200.
4. Verify that `/metrics` contains the name of your request counter.
5. Check that Prometheus reports its scrape targets as `UP`.
6. Stop and remove the services using:

   ```bash
   docker compose down -v
   ```

**Important:** The cleanup command must always run, even when one of the smoke tests fails.

If the job fails, print the Docker Compose logs to help identify the problem.

**Expected result**

By the end of this challenge, you should have a working observability stack that includes:

- Structured application logs.
- Prometheus metrics.
- Loki log aggregation.
- Grafana dashboards.
- Grafana alerting.
- Automated smoke tests in GitHub Actions.

You should also be able to generate traffic, identify performance issues, investigate errors, and understand what is happening inside your application without manually inspecting every container.

---

## Final note

The goal is not just to get all the tools running. You should understand how they work together and be able to explain how you would use them to detect, investigate, and respond to an issue in a real application.
