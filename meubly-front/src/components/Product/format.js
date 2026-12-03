// Formats partages par la fiche produit.

const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
export const formatPrice = (value) => (value == null ? "-" : euros.format(Number(value)));

const relative = new Intl.RelativeTimeFormat("fr", { numeric: "auto" });

/** « il y a 3 heures », « hier »... a partir d'une date ISO. */
export function timeAgo(iso, now = Date.now()) {
  const minutes = Math.round((new Date(iso).getTime() - now) / 60000);
  if (Math.abs(minutes) < 60) return relative.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return relative.format(hours, "hour");
  return relative.format(Math.round(hours / 24), "day");
}

/** Prix a comparer : livre si la livraison est connue, sinon prix seul. */
export const comparablePrice = (offer) => offer.total_price ?? offer.price;
