export interface Product {
  id: number;
  name: string;
  brand: string;
  packSize: string;
  category: string;
  imageUrl: string;
  mrp: number;
  active: boolean;
}
export interface Store {
  id: number;
  name: string;
  type: "ONLINE" | "LOCAL";
  address: string;
  localities: string;
  fee: number;
  deliveryMinutes: number;
  active: boolean;
}
export interface Offer {
  id: number;
  productId: number;
  storeId: number;
  price: number;
  stock: number;
  stale: boolean;
  updatedAt: string;
  offerText: string | null;
}
export interface Inventory {
  id?: number;
  productId: number;
  storeId: number;
  stock: number;
  regularPrice: number;
  offerPrice: number | null;
  offerText: string | null;
  offerStart: string | null;
  offerEnd: string | null;
  updatedAt?: string;
}
export interface Catalog {
  products: Product[];
  stores: Store[];
  offers: Offer[];
  sampleData: boolean;
}
export interface User {
  id: number;
  name: string;
  email: string;
  role: "SHOPPER" | "ADMIN";
}
export interface Line {
  productId: number;
  quantity: number;
  expiryDate?: string | null;
}
export interface CompareInput {
  locality: string;
  budget: number | null;
  items: Line[];
}
export interface Allocation extends Line {
  storeId: number;
  storeName: string;
  unitPrice: number;
  mrp: number;
  lineTotal: number;
  stale: boolean;
  updatedAt: string;
}
export interface Basket {
  key: string;
  stores: Pick<Store, "id" | "name" | "type" | "fee" | "deliveryMinutes">[];
  items: Allocation[];
  missing: number[];
  subtotal: number;
  discount: number;
  fees: number;
  total: number;
  complete: boolean;
  overBudget: number | null;
}
export interface Comparison {
  singleStores: Basket[];
  splitStores: Basket[];
  bestSingle: Basket | null;
  bestSplit: Basket | null;
  splitSavings: number;
  message: string;
}
export interface ListView {
  list: {
    id: number;
    name: string;
    locality: string;
    budget: number | null;
    updatedAt: string;
  };
  items: Line[];
}
export interface Plan {
  id: number;
  name: string;
  locality: string;
  createdAt: string;
  snapshot: string;
}
export interface Snapshot {
  request: CompareInput;
  basket: Basket;
  products: Product[];
}
export interface Review {
  id: number;
  author: string;
  targetType: string;
  targetId: number;
  rating: number;
  comment: string;
  createdAt: string;
}
export const EXPIRY_SOON_DAYS = 3;
// Must match GroceryService.EARLIEST_EXPIRY / LATEST_EXPIRY.
export const EXPIRY_MIN = "2000-01-01";
export const EXPIRY_MAX = "2099-12-31";
export interface ExpiryStatus {
  tone: "expired" | "soon" | "fresh";
  label: string;
}
// UTC midnight in ms. setUTCFullYear, unlike Date.UTC, keeps years 0-99 as-is.
function utcDay(year: number, monthIndex: number, day: number) {
  const d = new Date(0);
  d.setUTCFullYear(year, monthIndex, day);
  return d.getTime();
}
// Parses a strict "YYYY-MM-DD" calendar day; rejects rollovers like 2026-02-30.
function parseDay(date: string | null | undefined): number | null {
  const m = date ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(date) : null;
  if (!m) return null;
  const time = utcDay(+m[1], +m[2] - 1, +m[3]);
  const d = new Date(time);
  return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3]
    ? time
    : null;
}
export function validExpiryDate(date: string | null | undefined) {
  return (
    !date ||
    (parseDay(date) !== null && date >= EXPIRY_MIN && date <= EXPIRY_MAX)
  );
}
// Expiry dates are calendar days ("YYYY-MM-DD"), compared in local time.
export function expiryStatus(
  date: string | null | undefined,
  today = new Date(),
): ExpiryStatus | null {
  const expiry = parseDay(date);
  if (expiry === null) return null;
  const now = utcDay(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Math.round((expiry - now) / 86400000);
  const when = new Date(expiry).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  if (days < 0)
    return {
      tone: "expired",
      label: `Expired ${-days} day${days === -1 ? "" : "s"} ago (${when})`,
    };
  if (days === 0) return { tone: "soon", label: `Expires today (${when})` };
  if (days <= EXPIRY_SOON_DAYS)
    return {
      tone: "soon",
      label: `Expires in ${days} day${days === 1 ? "" : "s"} (${when})`,
    };
  return { tone: "fresh", label: `Best before ${when}` };
}
export const money = (paise: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(paise / 100);
