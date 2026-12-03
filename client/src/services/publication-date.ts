export type PublicationDatePrecision = "DAY" | "MONTH" | "YEAR";
export function datePrecision(value: string): PublicationDatePrecision {
  return /^\d{4}$/.test(value) ? "YEAR" : /^\d{4}-\d{2}$/.test(value) ? "MONTH" : "DAY";
}
export function dateInputValue(value: string, precision: PublicationDatePrecision = "DAY") {
  return value.slice(0, precision === "YEAR" ? 4 : precision === "MONTH" ? 7 : 10);
}
export function storedPublicationDate(value: string, precision: PublicationDatePrecision = "DAY") {
  if (!value) return "";
  return precision === "YEAR" ? `${value.slice(0,4)}-01-01` : precision === "MONTH" ? `${value.slice(0,7)}-01` : value.slice(0,10);
}
export function formatPublicationDate(value: string, precision: PublicationDatePrecision = "DAY") {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Date unavailable";
  return date.toLocaleDateString("en", {
    timeZone: "UTC", year: "numeric",
    ...(precision !== "YEAR" ? { month: "long" as const } : {}),
    ...(precision === "DAY" ? { day: "numeric" as const } : {}),
  });
}
