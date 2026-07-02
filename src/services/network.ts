import NetInfo, { type NetInfoState } from "@react-native-community/netinfo";

export type ConnectivityStatus = "online" | "degraded" | "offline";

function toConnectivityStatus(state: NetInfoState): ConnectivityStatus {
  if (state.isConnected === false || state.isInternetReachable === false) {
    return "offline";
  }

  if (state.isConnected === true && state.isInternetReachable === true) {
    return "online";
  }

  return "degraded";
}

export async function getCurrentConnectivityStatus(): Promise<ConnectivityStatus> {
  const state = await NetInfo.fetch();
  return toConnectivityStatus(state);
}

export function subscribeConnectivityStatus(
  onChange: (status: ConnectivityStatus) => void,
): () => void {
  return NetInfo.addEventListener((state) => {
    onChange(toConnectivityStatus(state));
  });
}
