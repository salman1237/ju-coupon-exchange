export function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function whatsAppLink(phone: string): string {
  // Local numbers are stored as 01XXXXXXXXX; the Bangladesh country code is
  // 880, so dropping the leading 0 and prepending "880" (not "88") gives the
  // correct E.164-style digits wa.me expects.
  const digits = phone.replace(/^0/, "");
  return `https://wa.me/880${digits}`;
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
