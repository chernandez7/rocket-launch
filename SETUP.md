# Setup Guide

This guide covers local development setup for Rocket Window.

## Related Docs

- [README.md](README.md)
- [ARCHITECTURE.md](ARCHITECTURE.md)
- [AGENTS.md](AGENTS.md)

## Prerequisites

- Node.js >= 20.19.4
- npm
- Git

Native targets:

- iOS: Xcode, Command Line Tools, CocoaPods
- Android: Android Studio, Android SDK, emulator or physical device

## Install Dependencies

```bash
npm install
```

If iOS native dependencies need refresh:

```bash
cd ios
pod install
cd ..
```

## Run The App

Start Expo dev server:

```bash
npm run start
```

Run directly on targets:

```bash
npm run ios
npm run android
npm run web
```

## Platform Notes

- Expo Go is useful for UI iteration but does not fully support all native modules in this app.
- In-app purchases and ads testing require a development or production build.
- In-app purchases are disabled until you copy `.env.example` to `.env` and set `EXPO_PUBLIC_REMOVE_ADS_PRODUCT_ID` to your store product ID.
- The AdMob IDs in `app.json` and `src/config/constants.ts` are Google's public test IDs. Replace them with your own before a release.
- Notification behavior can differ between simulators and real devices.

## Permissions

The app requests:

- Location: used for launch visibility estimation.
- Notifications: used for launch reminders.
- Tracking prompt on iOS: related to ad support in free tier.

Permission strings and plugin config are defined in `app.json`.

## Common Issues

### Native module missing in Expo Go

Symptom: purchase/ads functionality unavailable.

Expected behavior. Use `npm run ios` or `npm run android` for a dev build.

### iOS build fails after dependency changes

Try:

1. `cd ios && pod install`
2. Clean build folder in Xcode
3. Re-run `npm run ios`

### Android build issues

Verify Android SDK/JDK setup in Android Studio and re-run `npm run android`.

### No launches shown

Check network connectivity and retry pull-to-refresh on the Launches tab.
