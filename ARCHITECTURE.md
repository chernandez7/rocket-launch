# Architecture

Rocket Window is a tab-based Expo Router app with a layered src structure.

## High-Level Flow

1. Fetch upcoming launches from Launch Library API.
2. Normalize and filter launch objects.
3. Persist launches and app preferences in SQLite.
4. Compose screen-ready state in hooks.
5. Render tab screens and trigger user actions (alerts, filters, settings).

## Related Docs

- [README.md](README.md)
- [SETUP.md](SETUP.md)
- [AGENTS.md](AGENTS.md)

## Layers

## Routes: app/

- `app/_layout.tsx`: root router shell.
- `app/(tabs)/_layout.tsx`: tab navigation and tab-level screen options.
- `app/(tabs)/index.tsx`: launch list, search/filter, alert scheduling flow.
- `app/(tabs)/notifications.tsx`: scheduled alert management.
- `app/(tabs)/settings.tsx`: permission toggles and purchase actions.

## Data: src/data/

- `launchApi.ts`
  - Calls Launch Library endpoint.
  - Normalizes response into internal `Launch` shape.
  - Filters by lookahead window and sorts by launch date.
- `storage.ts`
  - SQLite tables: `launches` and `kv`.
  - Caches launches and stores key/value settings.

## Hooks: src/hooks/

- `useLaunches.ts`
  - Bootstraps local cache on app load.
  - Handles refresh from network.
  - Computes visibility metadata with user location.
  - Exposes state and actions to UI screens.

## Services: src/services/

- `location.ts`: permission + location retrieval.
- `notifications.ts`: permission checks + scheduling logic.
- `visibility.ts`: distance and visibility estimation.
- `useIAPSafe.ts`: safe IAP abstraction in environments lacking native module support.

## Types And Config

- `src/types/launch.ts`: core domain model and visibility result shape.
- `src/config/constants.ts`: API URL, lookahead days, alert defaults, product IDs.

## Key Design Choices

- Keep platform-dependent calls in services for easier testing and UI stability.
- Keep persistence and remote fetching separate from route components.
- Keep launch visibility calculation deterministic and side-effect free.
- Gracefully degrade when permissions are denied or native capabilities are unavailable.

## Extension Guidance

When adding features:

1. Add or update typed contracts first.
2. Add data/service logic in `src/` layers.
3. Expose orchestrated state via a hook.
4. Keep route components focused on rendering and user interactions.
5. Update README and this document if architecture boundaries change.
