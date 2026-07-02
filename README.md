# Rocket Window

Rocket Window is an Expo + React Native app for tracking upcoming rocket launches, estimating local visibility, and scheduling launch alerts.

## What It Does

- Shows upcoming launches from The Space Devs Launch Library API.
- Estimates whether a launch is likely visible from your location.
- Schedules local notifications before launch windows.
- Supports ad-free purchase flows (dev/prod builds, not Expo Go).
- Works across iOS, Android, and web (with native-feature differences).

## Tech Stack

- Expo SDK 57
- React Native 0.86
- React 19
- TypeScript (strict mode)
- Expo Router (file-based routing)
- expo-sqlite for local persistence
- expo-location and expo-notifications for device features

## Prerequisites

- Node.js >= 20.19.4
- npm
- For native runs:
  - iOS: Xcode + CocoaPods (macOS)
  - Android: Android Studio + SDK + emulator/device

## Quick Start

```bash
npm install
npm run start
```

Then choose a target from Expo CLI.

Useful scripts:

```bash
npm run ios
npm run android
npm run web
```

## Project Structure

- `app/`: Expo Router screens and layouts
  - `(tabs)/index.tsx`: Launch list, filtering, alert scheduling
  - `(tabs)/notifications.tsx`: Scheduled alert management
  - `(tabs)/settings.tsx`: Permissions and IAP preferences
- `src/data/`: API and persistence layers
- `src/hooks/`: stateful orchestration hooks
- `src/services/`: location, notifications, visibility, IAP wrapper
- `src/types/`: shared TypeScript models
- `src/config/`: constants and app-level settings

## Architecture Snapshot

Data flow for launches:

1. `src/data/launchApi.ts` fetches and normalizes remote launches.
2. `src/data/storage.ts` caches launches and key/value settings in SQLite.
3. `src/hooks/useLaunches.ts` orchestrates bootstrap, refresh, and computed visibility.
4. `app/(tabs)/index.tsx` renders list/search/filter UI and schedules alerts.

See [ARCHITECTURE.md](ARCHITECTURE.md) for details.

## Agent-Friendly Docs

- [AGENTS.md](AGENTS.md): canonical agent operating guide for this repo.
- [copilot-instructions.md](copilot-instructions.md): GitHub Copilot-focused rules.
- [.instructions.md](.instructions.md): generic instruction-compatible rules.
- [SETUP.md](SETUP.md): platform setup and troubleshooting.
- [CONTRIBUTING.md](CONTRIBUTING.md): contribution and PR workflow.

## Development Workflow

1. Make focused, minimal changes.
2. Keep logic in `src/` and UI behavior in `app/` routes.
3. Maintain strict TypeScript quality and avoid `any` unless unavoidable.
4. Validate impacted paths locally before opening a PR.
5. Update docs when architecture or workflow changes.

## Notes

- Native purchase and ads modules are not fully available in Expo Go.
- Notification scheduling is device-local; reinstalling the app can clear state.
- Location permission is required for visibility estimation.
