# Contributing

Thanks for contributing to Rocket Window.

## Branch And Commit Style

- Use focused branches, for example:
  - `feature/...`
  - `fix/...`
  - `docs/...`
- Use imperative commit messages, for example:
  - `Add launch visibility fallback`
  - `Update setup docs for iOS pods`

## Pull Request Expectations

1. Describe what changed and why.
2. Keep PRs focused and reasonably small.
3. Call out user-visible behavior changes.
4. Include docs updates when architecture/workflow changes.

## Code Expectations

- Follow AGENTS.md and instruction files.
- Keep strict TypeScript quality.
- Avoid unrelated refactors in functional change PRs.
- Preserve graceful handling of permission denials and unavailable native modules.

## Local Validation

Run what is relevant to your change:

```bash
npm run typecheck
npm run test:unit
npm run test:e2e:smoke
npm run test:e2e:full
npm run start
npm run web
npm run ios
npm run android
```

Use at least one runnable target before opening a PR when feasible.

## Git Hook Gates

This repo enforces local hooks through `simple-git-hooks`:

- `pre-commit` runs `npm run validate:precommit` (compile + unit tests)
- `pre-push` runs `npm run validate:prepush` (mobile smoke E2E via Maestro)

If hooks are missing locally, run:

```bash
npm run prepare
```

Do not bypass hooks. Fix failing checks before commit/push.

## Native And Generated Files

- Do not manually edit generated build artifacts.
- Do not commit secrets, keys, or credentials.

## Documentation

Update docs when any of the following changes:

- Setup steps
- Architecture boundaries
- Agent/contributor rules
- User-facing behavior in launch, notification, or settings flows
