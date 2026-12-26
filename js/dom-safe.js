/** Helpers to reduce XSS risk when rendering untrusted strings in HTML. */
export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function escapeAttr(value) {
  return escapeHtml(value).replaceAll("`", "&#96;");
}

export function normalizeInstagramUsername(value) {
  let username = String(value || "").trim();
  username = username.replace(/^https?:\/\/(www\.)?instagram\.com\//i, "");
  username = username.replace(/^@/, "");
  username = username.split(/[/?#]/)[0];
  return username.replace(/[^a-zA-Z0-9._]/g, "").slice(0, 30);
}

export function clampDiscount(value) {
  return Math.max(0, Math.min(90, Math.round(Number(value) || 0)));
}