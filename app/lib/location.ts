export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface DeviceLocation extends Coordinates {
  accuracyM: number;
}

export function captureDeviceLocation(timeoutMs = 30_000): Promise<DeviceLocation> {
  if (!navigator.geolocation) {
    return Promise.reject(new Error("This device can’t share its location. Choose another check-in option."));
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (![coords.latitude, coords.longitude, coords.accuracy].every(Number.isFinite)
          || coords.latitude < -90 || coords.latitude > 90
          || coords.longitude < -180 || coords.longitude > 180
          || coords.accuracy < 0) {
          reject(new Error("We couldn’t get your location. Try again or choose another check-in option."));
          return;
        }
        resolve({ latitude: coords.latitude, longitude: coords.longitude, accuracyM: coords.accuracy });
      },
      (error) => {
        const message = error.code === error.PERMISSION_DENIED
          ? "Location access is turned off. Allow it in your device settings or choose another check-in option."
          : error.code === error.TIMEOUT
            ? "We couldn’t find your location. Try outside, or choose another check-in option."
            : "We couldn’t get your location. Try again or choose another check-in option.";
        reject(new Error(message));
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: timeoutMs },
    );
  });
}

export function haversineMeters(a: Coordinates, b: Coordinates): number {
  const earthRadiusM = 6_371_000;
  const toRadians = (degrees: number) => degrees * Math.PI / 180;
  const latitudeDelta = toRadians(b.latitude - a.latitude);
  const longitudeDelta = toRadians(b.longitude - a.longitude);
  const aValue = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(toRadians(a.latitude)) * Math.cos(toRadians(b.latitude)) * Math.sin(longitudeDelta / 2) ** 2;
  const boundedA = Math.min(1, Math.max(0, aValue));
  return earthRadiusM * 2 * Math.atan2(Math.sqrt(boundedA), Math.sqrt(1 - boundedA));
}
