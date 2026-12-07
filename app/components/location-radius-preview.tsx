interface LocationRadiusPreviewProps {
  radiusM: number;
  accuracyM: number;
}

export default function LocationRadiusPreview({ radiusM, accuracyM }: LocationRadiusPreviewProps) {
  return (
    <div
      className="location-preview"
      role="img"
      aria-label={`Coverage outline centered on the captured location. Radius ${radiusM} metres; diameter ${radiusM * 2} metres.`}
    >
      <svg className="coverage-svg" viewBox="0 0 320 180" aria-hidden="true">
        <rect x="1" y="1" width="318" height="178" rx="14" fill="var(--surface)" />
        <path d="M0 44h320M0 136h320M58 0v180M262 0v180" stroke="var(--line)" strokeWidth="1" />
        <circle cx="160" cy="90" r="58" fill="var(--surface-muted)" stroke="var(--foreground)" strokeWidth="2" />
        <path d="M160 90h58" stroke="var(--muted)" strokeWidth="1.5" strokeDasharray="4 4" />
        <circle cx="160" cy="90" r="8" fill="var(--surface)" stroke="var(--foreground)" strokeWidth="2" />
        <circle cx="160" cy="90" r="3" fill="var(--foreground)" />
        <text x="185" y="82" fill="var(--muted-strong)" fontSize="11" fontWeight="600">radius</text>
      </svg>
      <div className="location-preview-caption">
        <strong>{radiusM} m radius (about {Math.round(radiusM * 3.28084)} ft)</strong>
        <span>{radiusM * 2} m across · centered on your captured location</span>
        <span>Device location accuracy: about ±{Math.round(accuracyM)} m</span>
      </div>
      <p className="form-note">Schematic outline only; this preview does not show a street map.</p>
    </div>
  );
}
