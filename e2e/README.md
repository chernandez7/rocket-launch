# Mobile E2E (Maestro)

This project uses Maestro as the native mobile E2E framework.

## Prerequisites

- Install Maestro CLI:

```bash
curl -Ls "https://get.maestro.mobile.dev" | bash
```

- A booted iOS simulator or Android emulator/device.
- The app installed on that device with app id `com.rocketwindow.app`.

## Run E2E Locally

```bash
npm run test:e2e:smoke
npm run test:e2e:full
```

Suites:

- `smoke`: must-pass core app shell and tab navigation checks (used by pre-push).
- `full`: broader coverage for launch interactions, permissions, alerts, and settings flows.

Flow directories:

- `e2e/flows/smoke`
- `e2e/flows/full`

## Flow Design

- Keep flows deterministic and short.
- Prefer assertions on stable visible text.
- Reserve system dialog testing for dedicated flows because prompts are platform-specific.
