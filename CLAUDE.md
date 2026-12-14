# Standing rules for this repository

## Dependency and security updates: one PR per target branch
When using GitHub Security or Dependabot (or any automation or manual process) to monitor,
update and secure dependencies, create a **single pull request containing all updates that
target a given branch** (`alpha`, `beta`, `release-candidate`, `latest`). This avoids and
minimises PR merge races and lockfile conflicts.

- `.github/dependabot.yml` groups every package into one group per ecosystem per branch,
  for both version updates and security updates. Do not add per-package PRs, or narrow
  the `patterns: ["*"]` groups.
- GitHub cannot group across ecosystems, so npm and GitHub Actions are one PR each per
  branch; that is the minimum possible.
- When fixing several advisories or bumps by hand, combine them into one PR per target branch.
- Forward-ports of security fixes (`forward-port-security.yml`) are one PR per channel branch.
- Keep the Dependabot `open-pull-requests-limit` low so PRs do not stack up.

## Models
Use Opus for planning and analysis; Sonnet or Haiku for implementation.

## Questions
Surface questions, decisions and clarifications with the structured question tool.

## Branches
`latest` is the default/stable branch; `alpha`, `beta` and `release-candidate` are channel
branches. Security config and workflows must cover all four.
