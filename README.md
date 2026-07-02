# Rocket Window

![Coverage](https://img.shields.io/badge/Coverage-Jest%20Tracked-2ea44f)
![Typecheck](https://img.shields.io/badge/Typecheck-tsc%20--noEmit-3178c6)
![Unit%20Tests](https://img.shields.io/badge/Unit%20Tests-Jest-c21325)
![Mobile%20E2E](https://img.shields.io/badge/Mobile%20E2E-Maestro-0ea5e9)
![Platforms](https://img.shields.io/badge/Platforms-iOS%20%7C%20Android%20%7C%20Web-6b7280)
![Expo](https://img.shields.io/badge/Expo-SDK%2057-111827)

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
npm run typecheck
npm run test:unit
npm run test:e2e:smoke
npm run test:e2e:full
npm run test:unit:coverage
```

Coverage reports are generated with Jest and written to `coverage/`.

## Quality Gates (Git Hooks)

This repository uses `simple-git-hooks` to enforce local quality gates:

- `pre-commit`: `npm run validate:precommit` (TypeScript compile + Jest unit tests)
- `pre-push`: `npm run validate:prepush` (Maestro mobile smoke E2E)

Hooks are installed via the `prepare` script during `npm install`.

### Maestro Notes

- Install Maestro CLI locally:

```bash
curl -Ls "https://get.maestro.mobile.dev" | bash
```

- Start an iOS simulator or Android emulator/device.
- Ensure the app with app id `com.rocketwindow.app` is installed before running `npm run test:e2e:smoke` or `npm run test:e2e:full`.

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
