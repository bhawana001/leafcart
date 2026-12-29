export type Product = {
  id: number;
  name: string;
  category: string;
  price: number;
  inStock: boolean;
};

export type Cart = {
  items: { product: Product; quantity: number; lineTotal: number }[];
  subtotal: number;
  promo: string | null;
  discount: number;
  total: number;
};

export type Order = {
  id: number;
  lines: { name: string; price: number; quantity: number }[];
  discount: number;
  total: number;
  name: string;
  address: string;
  postcode: string;
  deliveryDate: string;
  status: "Processing" | "Confirmed" | "Cancelled";
};

export async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Something went wrong.");
  return data as T;
}

export const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
