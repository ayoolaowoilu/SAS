function readVercelHeader(headers: Headers, name: string, maxLength: number): string | null {
  const value = headers.get(name)?.trim();
  if (!value) return null;

  try {
    const decoded = decodeURIComponent(value)
      .replace(/[\u0000-\u001f\u007f]/g, "")
      .trim();
    return decoded ? decoded.slice(0, maxLength) : null;
  } catch {
    return null;
  }
}

export function getVercelIpArea(headers: Headers): string | null {
  const city = readVercelHeader(headers, "x-vercel-ip-city", 100);
  const region = readVercelHeader(headers, "x-vercel-ip-country-region", 20);
  const country = readVercelHeader(headers, "x-vercel-ip-country", 2);
  const parts = [city, region, country].filter((part, index, values) => part && values.indexOf(part) === index);
  return parts.length > 0 ? parts.join(", ").slice(0, 200) : null;
}
