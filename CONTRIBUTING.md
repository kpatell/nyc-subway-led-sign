# Contributing to Chelsea 23rd St NYC Subway LED Sign

## Branching & Pull Requests

- Never commit directly to `main`. Create a descriptive branch (`feat/...`, `fix/...`, `chore/...`, `docs/...`).
- Keep pull requests focused and ensure all checks in GitHub Actions CI pass before merging.
- Use the PR template checklist and title PRs using Conventional Commits.
- Pull requests opened by `dependabot[bot]` automatically enable squash auto-merge via `.github/workflows/dependabot-auto-merge.yml` and merge as soon as all required CI checks pass.

## Conventional Commits

All commit messages and PR titles must follow [Conventional Commits](https://www.conventionalcommits.org/):

```text
<type>[optional (scope)][!]: <description>
```

Allowed types:
- `feat`: New feature (e.g., `feat(sign): add 23rd & 7th 1-train board`)
- `fix`: Bug fix (e.g., `fix(proxy): handle empty GTFS-RT stopTimeUpdate list`)
- `docs`: Documentation changes (`docs(readme): document GTFS-RT proxy endpoints`)
- `chore`: Maintenance, deps, tooling (`chore(deps): update react-query`)
- `ci`: CI workflow or GitHub config (`ci: add PR conventional commit check`)
- `refactor`, `perf`, `style`, `test`, `build`, `revert`

Maximum header length: `100` characters.

## Local Git Hooks

Activate the versioned `.githooks/` hooks once per clone:

```bash
npm run prepare
```

This enforces:
1. `pre-commit`: blocks commits on `main`/`master`, blocks staged `.env` secrets, and runs `npm run typecheck && npm run lint`.
2. `commit-msg`: validates the commit header against `commitlint.config.mjs` rules.

## Validation Before Pushing

```bash
npm run validate
```
