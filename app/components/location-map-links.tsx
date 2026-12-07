import type { Coordinates, DeviceLocation } from "../lib/location";

interface LocationMapLinksProps {
  activityLocation: Coordinates;
  deviceLocation?: DeviceLocation;
}

function googleMapsUrl(location: Coordinates): string {
  return `https://www.google.com/maps/search/?api=1&query=${location.latitude},${location.longitude}`;
}

function openStreetMapUrl(location: Coordinates): string {
  return `https://www.openstreetmap.org/?mlat=${location.latitude}&mlon=${location.longitude}#map=18/${location.latitude}/${location.longitude}`;
}

export default function LocationMapLinks({ activityLocation, deviceLocation }: LocationMapLinksProps) {
  const directionsUrl = deviceLocation
    ? `https://www.google.com/maps/dir/?api=1&origin=${deviceLocation.latitude},${deviceLocation.longitude}&destination=${activityLocation.latitude},${activityLocation.longitude}`
    : null;

  return (
    <section className="location-map-links" aria-label="External map options">
      {deviceLocation && (
        <>
          <p className="location-coordinates">
            Your device: {deviceLocation.latitude.toFixed(6)}, {deviceLocation.longitude.toFixed(6)}
          </p>
          <p className="location-coordinates">Reported device accuracy: about ±{Math.round(deviceLocation.accuracyM)} m</p>
        </>
      )}
      <p className="location-coordinates">
        Activity: {activityLocation.latitude.toFixed(6)}, {activityLocation.longitude.toFixed(6)}
      </p>
      <div className="location-map-actions">
        {deviceLocation && (
          <a className="button button-secondary button-small" href={googleMapsUrl(deviceLocation)} target="_blank" rel="noopener noreferrer">
            View my location
          </a>
        )}
        <a className="button button-secondary button-small" href={googleMapsUrl(activityLocation)} target="_blank" rel="noopener noreferrer">
          View activity location
        </a>
        {directionsUrl && (
          <a className="button button-secondary button-small" href={directionsUrl} target="_blank" rel="noopener noreferrer">
            Directions in Google Maps
          </a>
        )}
        <a className="text-button location-map-link" href={openStreetMapUrl(activityLocation)} target="_blank" rel="noopener noreferrer">
          OpenStreetMap
        </a>
      </div>
      <p className="form-note">Map links open only when selected. The reported device accuracy is an estimate, not an exact GPS guarantee.</p>
    </section>
  );
}
