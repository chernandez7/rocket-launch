import * as Location from "expo-location";

export type UserLocation = {
  latitude: number;
  longitude: number;
};

export async function requestLocationPermission(): Promise<boolean> {
  const status = await Location.requestForegroundPermissionsAsync();
  return status.granted;
}

export async function getCurrentUserLocation(): Promise<UserLocation | null> {
  const permission = await Location.getForegroundPermissionsAsync();
  if (!permission.granted) {
    return null;
  }

  const position = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });

  return {
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
  };
}
