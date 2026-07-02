/**
 * IAP hook that gracefully stubs when expo-iap native module isn't available
 * (e.g. in Expo Go). In a production/dev build expo-iap is fully functional.
 */

import Constants from "expo-constants";

function isWebRuntime(): boolean {
  return typeof window !== "undefined" && typeof document !== "undefined";
}

type IAPState = {
  connected: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  products: any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  availablePurchases: any[];
  fetchProducts: (params: { skus: string[]; type?: string }) => Promise<void>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  requestPurchase: (params: any) => Promise<any>;
  getAvailablePurchases: () => Promise<void>;
  restorePurchases: () => Promise<void>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  finishTransaction: (params: any) => Promise<void>;
  reconnect: () => Promise<boolean>;
};

const STUB: IAPState = {
  connected: false,
  products: [],
  availablePurchases: [],
  fetchProducts: async () => {},
  requestPurchase: async () => null,
  getAvailablePurchases: async () => {},
  restorePurchases: async () => {},
  finishTransaction: async () => {},
  reconnect: async () => false,
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let resolvedUseIAP: ((opts?: any) => IAPState) | null = null;

function getUseIAP() {
  if (resolvedUseIAP !== null) {
    return resolvedUseIAP;
  }

  if (Constants.appOwnership === "expo" || isWebRuntime()) {
    resolvedUseIAP = () => STUB;
    return resolvedUseIAP;
  }

  try {
    // Dynamic require so Metro doesn't eagerly initialize TurboModuleRegistry
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require("expo-iap");
    resolvedUseIAP = mod.useIAP;
  } catch {
    resolvedUseIAP = () => STUB;
  }
  return resolvedUseIAP!;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function useIAPSafe(opts?: any): IAPState {
  try {
    const hook = getUseIAP();
    // eslint-disable-next-line react-hooks/rules-of-hooks
    return hook(opts) as IAPState;
  } catch {
    return STUB;
  }
}
