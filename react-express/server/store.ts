import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export type Product = {
  id: number;
  name: string;
  category: string;
  price: number;
  inStock: boolean;
};

export type OrderLine = { name: string; price: number; quantity: number };

export type Order = {
  id: number;
  userId: number;
  lines: OrderLine[];
  discount: number;
  total: number;
  name: string;
  address: string;
  postcode: string;
  deliveryDate: string;
  placedAt: number;
  cancelled: boolean;
};

export type Session = {
  userId: number | null;
  cart: Map<number, number>;
  promo: string | null;
};

type User = { id: number; email: string; salt: string; hash: Buffer };

const CONFIRM_AFTER_MS = 5000;

export const promoCodes: Record<string, number> = { WELCOME10: 10 };

export const products: Product[] = [
  { id: 1, name: "Monstera Deliciosa", category: "Indoor", price: 3400, inStock: true },
  { id: 2, name: "Snake Plant", category: "Indoor", price: 2200, inStock: true },
  { id: 3, name: "Golden Pothos", category: "Indoor", price: 1450, inStock: true },
  { id: 4, name: "Lavender", category: "Outdoor", price: 950, inStock: true },
  { id: 5, name: "Olive Tree", category: "Outdoor", price: 5800, inStock: false },
  { id: 6, name: "Rosemary", category: "Herbs", price: 650, inStock: true },
  { id: 7, name: "Basil", category: "Herbs", price: 425, inStock: true },
  { id: 8, name: "Terracotta Pot", category: "Accessories", price: 1200, inStock: true },
];

export const orders: Order[] = [];
const users: User[] = [];
const sessions = new Map<string, Session>();

export function createUser(email: string, password: string): User | null {
  if (users.some((u) => u.email === email)) return null;
  const salt = randomBytes(16).toString("hex");
  const user = { id: users.length + 1, email, salt, hash: scryptSync(password, salt, 32) };
  users.push(user);
  return user;
}

export function checkLogin(email: string, password: string): User | null {
  const user = users.find((u) => u.email === email);
  if (!user) return null;
  return timingSafeEqual(user.hash, scryptSync(password, user.salt, 32)) ? user : null;
}

export function findUser(id: number | null): User | undefined {
  return users.find((u) => u.id === id);
}

export function getSession(id: string | undefined): Session | undefined {
  return id ? sessions.get(id) : undefined;
}

export function saveSession(session: Session): string {
  const id = randomBytes(24).toString("hex");
  sessions.set(id, session);
  return id;
}

export function dropSession(id: string | undefined) {
  if (id) sessions.delete(id);
}

export function cartView(session: Session) {
  const items = [...session.cart].map(([id, quantity]) => {
    const product = products.find((p) => p.id === id)!;
    return { product, quantity, lineTotal: product.price * quantity };
  });
  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const percent = session.promo ? promoCodes[session.promo] : 0;
  const discount = Math.round((subtotal * percent) / 100);
  return { items, subtotal, promo: session.promo, discount, total: subtotal - discount };
}

export function orderView(order: Order) {
  const status = order.cancelled
    ? "Cancelled"
    : Date.now() - order.placedAt < CONFIRM_AFTER_MS
      ? "Processing"
      : "Confirmed";
  const { userId, placedAt, cancelled, ...rest } = order;
  return { ...rest, status };
}

createUser("demo@leafcart.example", "greenhouse");
