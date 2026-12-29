import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { money, request, type Cart, type Order } from "../api";

type Props = { cart: Cart; onPlaced: () => Promise<void> };

export default function Checkout({ cart, onPlaced }: Props) {
  const [error, setError] = useState("");
  const [placing, setPlacing] = useState(false);
  const navigate = useNavigate();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    setPlacing(true);
    try {
      const order = await request<Order>("/orders", "POST", form);
      navigate(`/orders/${order.id}`);
      await onPlaced();
    } catch (e) {
      setError((e as Error).message);
      setPlacing(false);
    }
  }

  if (!cart.items.length) {
    return (
      <>
        <h1>Checkout</h1>
        <p>Your cart is empty. <Link to="/">Browse plants</Link></p>
      </>
    );
  }

  return (
    <>
      <h1>Checkout</h1>
      <p>Total to pay on delivery: <strong>{money(cart.total)}</strong></p>
      {error && <p className="error" role="alert">{error}</p>}
      <form className="stack" onSubmit={submit}>
        <label>Full name<input name="name" autoComplete="name" required /></label>
        <label>Address<input name="address" autoComplete="street-address" required /></label>
        <label>Postcode<input name="postcode" inputMode="numeric" autoComplete="postal-code" required /></label>
        <label>Delivery date<input type="date" name="deliveryDate" required /></label>
        <button disabled={placing}>Place order</button>
      </form>
    </>
  );
}
