import { Platform } from "react-native";

export const APP_NAME = "Rocket Window";
export const SPACEX_PROVIDER_NAME = "SpaceX";

export const DEFAULT_ALERT_MINUTES = 15;
export const DEFAULT_MIN_ELEVATION_DEG = 8;
export const DEFAULT_ROCKET_ALTITUDE_KM = 120;

// Store product ID for the one-time "remove ads" purchase. Set it in `.env`;
// purchases stay disabled when it is empty.
export const REMOVE_ADS_PRODUCT_ID =
  process.env.EXPO_PUBLIC_REMOVE_ADS_PRODUCT_ID?.trim() ?? "";

export const ADMOB_APP_ID_IOS = "ca-app-pub-3940256099942544~1458002511";
export const ADMOB_APP_ID_ANDROID = "ca-app-pub-3940256099942544~3347511713";
export const ADMOB_BANNER_UNIT_ID_TEST = Platform.select({
  ios: "ca-app-pub-3940256099942544/2934735716",
  android: "ca-app-pub-3940256099942544/6300978111",
  default: "ca-app-pub-3940256099942544/6300978111",
});

export const LAUNCH_LOOKAHEAD_DAYS = 14;
export const SPACEDEVS_BASE_URL = "https://ll.thespacedevs.com/2.2.0";

export const ALERT_MINUTES_OPTIONS = [5, 10, 15, 30, 60] as const;
export type AlertMinutes = (typeof ALERT_MINUTES_OPTIONS)[number];
