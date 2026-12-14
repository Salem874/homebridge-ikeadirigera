# Security Policy

## Supported versions

Security fixes are applied to the latest stable release (`latest` branch) and are
forward-ported to the `alpha`, `beta` and `release-candidate` channel branches.

## Reporting a vulnerability

Please **do not** open a public issue. Use GitHub's private vulnerability reporting:
**Security tab > Report a vulnerability** on this repository. Include the affected
version, a description, and steps to reproduce. You can expect an initial response
within a few days.

## Automated checks

Dependabot (version and security updates), CodeQL, dependency review, a weekly
`npm audit` of every channel branch, OpenSSF Scorecard and GitHub secret scanning run
on this repository. See `docs/SECURITY_AUTOMATION.md`.
