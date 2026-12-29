import { Router, json, type Request, type Response } from "express";
import {
  cartView,
  checkLogin,
  createUser,
  dropSession,
  findUser,
  getSession,
  orderView,
  orders,
  products,
  promoCodes,
  saveSession,
  type Session,
} from "./store";

export const api = Router();
api.use(json());

function sessionId(req: Request): string | undefined {
  return req.headers.cookie?.match(/(?:^|;\s*)sid=([^;]+)/)?.[1];
}

function startSession(res: Response, session: Session) {
  res.cookie("sid", saveSession(session), { httpOnly: true, sameSite: "lax" });
}

function currentSession(req: Request, res: Response): Session {
  const existing = getSession(sessionId(req));
  if (existing) return existing;
  const session: Session = { userId: null, cart: new Map(), promo: null };
  startSession(res, session);
  return session;
}

function signIn(req: Request, res: Response, userId: number) {
  const session = currentSession(req, res);
  dropSession(sessionId(req));
  startSession(res, { ...session, userId });
}

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

function tomorrow(): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return date.toLocaleDateString("en-CA");
}

api.get("/me", (req, res) => {
  const user = findUser(currentSession(req, res).userId);
  res.json({ email: user?.email ?? null });
});

api.post("/signup", (req, res) => {
  const email = text(req.body?.email).toLowerCase();
  const password = String(req.body?.password ?? "");
  if (!/^\S+@\S+\.\S+$/.test(email)) return void res.status(400).json({ error: "Enter a valid email address." });
  if (password.length < 8) return void res.status(400).json({ error: "Password must be at least 8 characters." });
  const user = createUser(email, password);
  if (!user) return void res.status(409).json({ error: "An account with this email already exists." });
  signIn(req, res, user.id);
  res.status(201).json({ email });
});

api.post("/login", (req, res) => {
  const user = checkLogin(text(req.body?.email).toLowerCase(), String(req.body?.password ?? ""));
  if (!user) return void res.status(401).json({ error: "Email or password is incorrect." });
  signIn(req, res, user.id);
  res.json({ email: user.email });
});

api.post("/logout", (req, res) => {
  dropSession(sessionId(req));
  res.clearCookie("sid").json({ email: null });
});

api.get("/products", (req, res) => {
  const q = text(req.query.q).toLowerCase();
  const category = text(req.query.category);
  res.json(
    products.filter((p) => p.name.toLowerCase().includes(q) && (!category || p.category === category)),
  );
});

api.get("/cart", (req, res) => void res.json(cartView(currentSession(req, res))));

api.post("/cart", (req, res) => {
  const session = currentSession(req, res);
  const product = products.find((p) => p.id === req.body?.productId);
  if (!product?.inStock) return void res.status(400).json({ error: "This product is not available." });
  session.cart.set(product.id, Math.min((session.cart.get(product.id) ?? 0) + 1, 20));
  res.json(cartView(session));
});

api.patch("/cart/:id", (req, res) => {
  const session = currentSession(req, res);
  const id = Number(req.params.id);
  const quantity = Number(req.body?.quantity);
  if (!session.cart.has(id)) return void res.status(404).json({ error: "Item not in cart." });
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
    return void res.status(400).json({ error: "Quantity must be between 1 and 20." });
  }
  session.cart.set(id, quantity);
  res.json(cartView(session));
});

api.delete("/cart/:id", (req, res) => {
  const session = currentSession(req, res);
  session.cart.delete(Number(req.params.id));
  res.json(cartView(session));
});

api.post("/cart/promo", (req, res) => {
  const session = currentSession(req, res);
  const code = text(req.body?.code).toUpperCase();
  if (!Object.hasOwn(promoCodes, code)) return void res.status(400).json({ error: "This promo code is not valid." });
  session.promo = code;
  res.json(cartView(session));
});

api.use("/orders", (req, res, next) => {
  if (!currentSession(req, res).userId) return void res.status(401).json({ error: "Log in to continue." });
  next();
});

api.get("/orders", (req, res) => {
  const { userId } = currentSession(req, res);
  res.json(orders.filter((o) => o.userId === userId).map(orderView).reverse());
});

api.post("/orders", (req, res) => {
  const session = currentSession(req, res);
  const cart = cartView(session);
  const name = text(req.body?.name);
  const address = text(req.body?.address);
  const postcode = text(req.body?.postcode);
  const deliveryDate = text(req.body?.deliveryDate);

  if (!cart.items.length) return void res.status(400).json({ error: "Your cart is empty." });
  if (!name || !address) return void res.status(400).json({ error: "Enter your name and address." });
  if (!/^\d{6}$/.test(postcode)) return void res.status(400).json({ error: "Postcode must be 6 digits." });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deliveryDate) || deliveryDate < tomorrow()) {
    return void res.status(400).json({ error: "Delivery date must be tomorrow or later." });
  }

  const order = {
    id: 1001 + orders.length,
    userId: session.userId!,
    lines: cart.items.map((i) => ({ name: i.product.name, price: i.product.price, quantity: i.quantity })),
    discount: cart.discount,
    total: cart.total,
    name,
    address,
    postcode,
    deliveryDate,
    placedAt: Date.now(),
    cancelled: false,
  };
  orders.push(order);
  session.cart.clear();
  session.promo = null;
  res.status(201).json(orderView(order));
});

function ownOrder(req: Request, res: Response) {
  const { userId } = currentSession(req, res);
  const order = orders.find((o) => o.id === Number(req.params.id) && o.userId === userId);
  if (!order) res.status(404).json({ error: "Order not found." });
  return order;
}

api.get("/orders/:id", (req, res) => {
  const order = ownOrder(req, res);
  if (order) res.json(orderView(order));
});

api.post("/orders/:id/cancel", (req, res) => {
  const order = ownOrder(req, res);
  if (!order) return;
  order.cancelled = true;
  res.json(orderView(order));
});

api.use((_req, res) => void res.status(404).json({ error: "Not found." }));
