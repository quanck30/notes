export function yen(n: number) {
  return `¥${n.toLocaleString("en-US")}`;
}

// "2026-12-31" hoặc timestamp → "31/12"
export function dayMonth(value: string) {
  const d = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

export function mapsUrl(address: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}
