# Copilot Instructions For Rocket Window

This file adapts repository agent guidance for GitHub Copilot use.
Canonical rules are defined in AGENTS.md.

## Primary Goals

- Implement user requests with minimal, targeted edits.
- Keep code aligned with existing Expo Router + TypeScript patterns.
- Preserve current behavior unless change is explicitly requested.

## Repo-Aware Conventions

1. Keep route UI code in `app/` files.
2. Keep API and storage logic in `src/data/`.
3. Keep side-effectful integrations in `src/services/`.
4. Keep orchestration and derived state in custom hooks under `src/hooks/`.
5. Keep shared contracts in `src/types/` and constants in `src/config/`.

## Coding Expectations

- Use TypeScript strict-friendly code.
- Prefer named exports in shared modules; default exports are acceptable for route components.
- Keep async error handling explicit and user-safe.
- Avoid introducing `any`; if unavoidable, contain it and document why.
- Avoid broad refactors unless the user asks for one.

## Native/Platform Notes

- Do not edit generated artifacts in `ios/Pods/` or build outputs.
- Consider Expo Go limitations for native modules (ads, IAP).
- Keep permission prompts and denial paths resilient.

## Quality Checks Before Finalizing

1. Ensure changed files compile/type-check logically.
2. Ensure imports are valid and consistent.
3. Ensure docs are updated when workflow or architecture changes.
4. Prefer simple and readable implementations over cleverness.

## If Instructions Conflict

Follow AGENTS.md.
