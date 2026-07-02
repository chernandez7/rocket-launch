# AGENTS

This file is the canonical operating guide for coding agents in this repository.

## Mission

Build and maintain Rocket Window with safe, focused, and testable changes. Prefer incremental edits that preserve app behavior and developer velocity.

## Project Context

- Framework: Expo + React Native + TypeScript strict mode.
- Routing: Expo Router file-based routes under `app/`.
- Core domain: launch tracking, visibility estimation, local alerts.
- Persistence: `expo-sqlite` in `src/data/storage.ts`.
- External API: The Space Devs Launch Library via `src/data/launchApi.ts`.

## Source Of Truth

When there is conflict between instruction files, this file wins.

- `AGENTS.md` (canonical)
- `copilot-instructions.md` (adapter)
- `.instructions.md` (adapter)

See also:

- [README.md](README.md)
- [SETUP.md](SETUP.md)
- [ARCHITECTURE.md](ARCHITECTURE.md)

## Working Rules

1. Make minimal, scoped changes tied to the request.
2. Do not refactor unrelated code in the same change.
3. Preserve behavior unless the request explicitly changes behavior.
4. Keep data access in `src/data/`, side-effectful platform logic in `src/services/`, and orchestration in hooks.
5. Keep screens focused on composition and presentation.
6. Prefer explicit TypeScript types for exported functions and shared objects.
7. Never edit generated native dependency artifacts (for example under `ios/Pods/`).
8. Never commit secrets, API keys, tokens, or private certificates.

## Architecture Boundaries

- `app/`: route entrypoints, layout, and screen UI.
- `src/hooks/`: state orchestration and async lifecycle glue.
- `src/data/`: remote API fetch + local storage APIs.
- `src/services/`: device and integration concerns (location, notifications, IAP, visibility).
- `src/types/`: shared type contracts.
- `src/config/`: runtime constants.

## Feature Conventions

### Launch Retrieval

- Fetch and normalize in `src/data/launchApi.ts`.
- Keep network errors explicit and user-safe.
- Filter and sort launches deterministically.

### Visibility Logic

- Keep geographic math in `src/services/visibility.ts`.
- Keep formulas deterministic and free of UI concerns.

### Notifications

- Permission checks and scheduling logic live in `src/services/notifications.ts`.
- Reconcile stale notification IDs in storage-aware flows.

### Settings and IAP

- Keep persistence-backed settings in storage key/value APIs.
- Use `src/services/useIAPSafe.ts` abstraction to avoid crashing in Expo Go.

## Validation Checklist

For any non-trivial change:

1. Type check the changed code path.
2. Run target app entrypoint when possible (`npm run ios`, `npm run android`, or `npm run web`).
3. Verify no broken imports or unresolved modules.
4. Verify permission/error handling paths still degrade gracefully.
5. Update docs if behavior, setup, or architecture changed.

## Documentation Rules

- Keep docs concise and repo-specific.
- Prefer actionable steps over generic theory.
- Keep command examples copy/paste ready.

## Commit Guidance

- Group related changes into one coherent commit.
- Use imperative commit messages.
- Include doc updates with behavior or workflow changes.
