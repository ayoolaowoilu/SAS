interface LocationRadiusPreviewProps {
  radiusM: number;
}

export default function LocationRadiusPreview({ radiusM }: LocationRadiusPreviewProps) {
  return (
    <div
      className="location-preview"
      role="img"
      aria-label={`Coverage outline centered on the captured location. Radius ${radiusM} metres; diameter ${radiusM * 2} metres.`}
    >
      <svg className="coverage-svg" viewBox="0 0 320 180" aria-hidden="true">
        <rect x="1" y="1" width="318" height="178" rx="14" fill="#ffffff" />
        <path d="M0 44h320M0 136h320M58 0v180M262 0v180" stroke="#eeeeee" strokeWidth="1" />
        <circle cx="160" cy="90" r="58" fill="#eeeeee" stroke="#111111" strokeWidth="2" />
        <path d="M160 90h58" stroke="#555555" strokeWidth="1.5" strokeDasharray="4 4" />
        <circle cx="160" cy="90" r="8" fill="#ffffff" stroke="#111111" strokeWidth="2" />
        <circle cx="160" cy="90" r="3" fill="#111111" />
        <text x="185" y="82" fill="#333333" fontSize="11" fontWeight="600">radius</text>
      </svg>
      <div className="location-preview-caption">
        <strong>{radiusM} m radius</strong>
        <span>{radiusM * 2} m across · centered on your captured location</span>
      </div>
      <p className="form-note">Schematic outline only; this preview does not show a street map.</p>
    </div>
  );
}
