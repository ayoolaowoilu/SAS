export const MAX_LOCATION_ACCURACY_METERS = 100;

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface DeviceLocation extends Coordinates {
  accuracyM: number;
}

export function getLocationAccuracyLimit(radiusM: number): number {
  return Math.min(MAX_LOCATION_ACCURACY_METERS, radiusM);
}

export function captureDeviceLocation({
  targetAccuracyM = 15,
  timeoutMs = 30_000,
}: {
  targetAccuracyM?: number;
  timeoutMs?: number;
} = {}): Promise<DeviceLocation> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("This browser does not support location access."));
      return;
    }

    let bestLocation: DeviceLocation | null = null;
    let watchId: number | null = null;
    let timeoutId: number | null = null;
    let finished = false;

    function finish(location: DeviceLocation | null, error?: Error) {
      if (finished) return;
      finished = true;
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      if (location) {
        resolve(location);
      } else {
        reject(error || new Error("Could not determine your device location. Try again."));
      }
    }

    timeoutId = window.setTimeout(() => {
      if (bestLocation) {
        finish(bestLocation);
      } else {
        finish(null, new Error("Could not determine your device location. Check location access and try again."));
      }
    }, timeoutMs);

    try {
      watchId = navigator.geolocation.watchPosition(
        ({ coords }) => {
          if (![coords.latitude, coords.longitude, coords.accuracy].every(Number.isFinite)
            || coords.latitude < -90 || coords.latitude > 90
            || coords.longitude < -180 || coords.longitude > 180
            || coords.accuracy < 0) {
            return;
          }

          const location = {
            latitude: coords.latitude,
            longitude: coords.longitude,
            accuracyM: coords.accuracy,
          };
          if (!bestLocation || location.accuracyM < bestLocation.accuracyM) {
            bestLocation = location;
          }
          if (bestLocation.accuracyM <= targetAccuracyM) finish(bestLocation);
        },
        (locationError) => {
          if (bestLocation) {
            finish(bestLocation);
          } else {
            finish(null, new Error(locationError.message || "Allow location access to continue."));
          }
        },
        { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 0 },
      );
    } catch (error) {
      finish(null, error instanceof Error ? error : new Error("Could not start device location tracking."));
    }
  });
}
