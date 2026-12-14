# Security and dependency automation

What is automated (all free for public repositories) and the few GitHub settings that
can only be switched on in the web UI.

## What the repository now does by itself

| Feature | File | Covers |
|---|---|---|
| Dependabot **version** updates (npm + GitHub Actions), weekly, grouped minor/patch, 7-day cooldown, majors ignored | `.github/dependabot.yml` | `alpha`, `beta`, `release-candidate`, `latest` (one entry per branch) |
| Dependabot **security** updates | GitHub setting (below) | opened against `latest` only (GitHub limitation) |
| Forward-port of security fixes from `latest` to the channel branches | `.github/workflows/forward-port-security.yml` | alpha, beta, release-candidate |
| Auto-merge of Dependabot PRs once every check is green | `.github/workflows/dependabot-auto-merge.yml` | all four branches; needs `RELEASE_PAT` |
| CodeQL (JavaScript/TypeScript + Actions workflows), on push, PR and weekly | `.github/workflows/codeql.yml` | all four branches |
| Dependency review on pull requests (blocks new high/critical vulnerable deps) | `.github/workflows/dependency-review.yml` | PRs into all four branches |
| Daily `npm audit` + signature check of every channel branch | `.github/workflows/security-audit.yml` | all four branches (skips missing ones) |
| OpenSSF Scorecard (supply-chain posture) | `.github/workflows/scorecard.yml` | default branch |
| Build + tests on Node 22 / 24 / 26 | `.github/workflows/build.yml` | every push and PR |
| Vulnerability reporting policy | `SECURITY.md` | - |

Important: Dependabot only reads `dependabot.yml` from the **default branch** (`latest`),
and scheduled workflows only run from the default branch. **Merge this work into
`latest` first**; nothing above is active until then.

## Manual steps (GitHub web UI)

Open the repository on github.com. You need admin access.

### 1. Merge into the default branch
Open and merge a pull request from `claude/beautiful-gates-ybe2y4` into `latest`. The
`alpha`, `beta` and `release-candidate` branches already contain the same config.

### 2. Enable the security features
**Settings > Security > Advanced Security** (labelled *Code security* on some plans):

1. **Dependency graph** - Enable (usually already on for public repos).
2. **Dependabot alerts** - Enable.
3. **Dependabot security updates** - Enable (opens fix PRs against `latest`).
4. **Grouped security updates** - Enable (one PR for several advisories).
5. **Dependabot version updates** - this simply uses `.github/dependabot.yml`. After
   the merge, check **Insights > Dependency graph > Dependabot** shows the 8 update jobs
   with no errors.
6. **Code scanning > CodeQL analysis**: do **not** use *Default setup* - our workflow
   `codeql.yml` is the "advanced" setup and the two conflict. If Default setup is on,
   click **Switch to advanced** (or disable it) so only the workflow runs. Also enable
   **Copilot Autofix** if offered (free on public repos).
7. **Secret scanning** - Enable, and also enable **Push protection** (blocks pushes
   containing credentials) and **Validity checks** / **Non-provider patterns** if shown.
8. **Private vulnerability reporting** - Enable (what `SECURITY.md` points to).

### 3. Actions settings
**Settings > Actions > General**:
- *Workflow permissions*: **Read repository contents and packages permissions** (the
  workflows request extra permissions explicitly).
- Tick **Allow GitHub Actions to create and approve pull requests** (the forward-port
  workflow opens PRs).
- *Actions permissions*: allow GitHub-authored and the verified creators used here
  (`ossf`); consider "Require actions to be pinned to a full-length commit SHA" once
  Dependabot has pinned everything.

### 4. Create the secrets
**Settings > Secrets and variables > Actions > New repository secret**

- `RELEASE_PAT` (required for auto-merge): github.com > your avatar > **Settings >
  Developer settings > Personal access tokens > Fine-grained tokens > Generate new
  token**. Resource owner: you/the org; Repository access: *Only select repositories*
  -> `homebridge-ikeadirigera`; Permissions: **Contents: Read and write**, **Pull
  requests: Read and write**; expiry 90 days or more (set a reminder to rotate).
  Paste it as the secret value. Until it exists the auto-merge job just logs a warning.
- `BACKPORT_PAT` (optional): same token recipe (it can be the same token under this
  name). Makes CI run on forward-port PRs.

### 5. Labels
**Issues > Labels > New label**: create `dependencies` (Dependabot normally creates
it), `security` and `backport`.

### 6. Branch rules (recommended)
**Settings > Rules > Rulesets > New branch ruleset**, target `latest`, `alpha`,
`beta`, `release-candidate`: block force pushes and deletion; require a pull request;
require status checks `Build (22.x)`, `Build (24.x)`, `Build (26.x)` and `Analyze
(javascript-typescript)`. Do **not** require approving reviews on `alpha`/`beta`/
`release-candidate` if you want Dependabot auto-merge (or add the PAT owner to the
ruleset bypass list). Also enable **Settings > General > Automatically delete head
branches**.

### 7. Notifications
Click **Watch > Custom** and tick *Security alerts*, or set it under your
**Settings > Notifications > Subscriptions**. Alerts and failed scheduled runs email you.

### 8. Verify
1. **Actions** tab: run *CodeQL*, *Security audit*, *Scorecard* once with **Run
   workflow** and confirm they are green.
2. **Security** tab: Code scanning, Dependabot and Secret scanning are listed.
3. **Insights > Dependency graph > Dependabot > Last checked** is recent.
4. Open a throwaway PR into `alpha` to confirm Build, CodeQL and Dependency review run.

## How a fix flows
- Routine update: Dependabot -> PR into each branch -> checks -> auto-merged (after the
  7-day cooldown).
- Vulnerability: Dependabot alert -> security PR into `latest` -> auto-merged when green
  -> `forward-port-security.yml` opens PRs into alpha/beta/release-candidate (reviewed by
  a human) while the daily audit flags any branch still vulnerable.
- Known leftover: `npm audit` currently reports one moderate advisory in a dev-only
  transitive dependency (`glob` under `rimraf`); it does not fail the high-severity gate.

## Triage notes (known / expected findings)

- **`rejectUnauthorized: false` in `homebridge-ui/server.js`** (CodeQL
  `js/disabling-certificate-validation`, likely flagged): the DIRIGERA hub serves a
  self-signed certificate on the local network, so the pairing/device-list UI cannot
  validate it against a public CA (the `dirigera` library does the same). It only talks
  to the hub address the user typed in. Dismiss the alert in **Security > Code scanning**
  with reason *Won't fix* and the comment above. A future improvement is pinning the
  hub certificate fingerprint on first pairing.
- **`glob` (moderate, dev-only, via `rimraf`)**: build tooling only, never shipped in the
  published package; Dependabot will propose the fix when one is available.
- The HTML built in `homebridge-ui/public/app.js` escapes every interpolated value with
  `escapeHtml`; CodeQL DOM-XSS alerts there should be reviewed individually.

## Status when the 30-day GitHub Advanced Security trial was enabled (2026-12-14)

Verified by API: secret scanning and push protection **enabled**; Dependabot alerts and
Dependabot security updates **disabled** (turn on under Settings > Advanced Security);
CodeQL default setup **not configured** (correct - the workflow is used instead).
CodeQL and Build workflows completed successfully on alpha, beta and release-candidate.
