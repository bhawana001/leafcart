import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { money, request, type Cart } from "../api";

export default function CartPage({ cart, onCart }: { cart: Cart; onCart: (cart: Cart) => void }) {
  const [error, setError] = useState("");

  async function change(path: string, method: string, body?: unknown) {
    try {
      onCart(await request<Cart>(path, method, body));
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function update(event: FormEvent<HTMLFormElement>, id: number) {
    event.preventDefault();
    const quantity = Number(new FormData(event.currentTarget).get("quantity"));
    change(`/cart/${id}`, "PATCH", { quantity });
  }

  function applyPromo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    change("/cart/promo", "POST", { code: new FormData(event.currentTarget).get("code") });
  }

  if (!cart.items.length) {
    return (
      <>
        <h1>Your cart</h1>
        <p>Your cart is empty. <Link to="/">Browse plants</Link></p>
      </>
    );
  }

  return (
    <>
      <h1>Your cart</h1>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Item</th><th>Price</th><th>Quantity</th><th>Total</th><th></th></tr>
          </thead>
          <tbody>
            {cart.items.map(({ product, quantity, lineTotal }) => (
              <tr key={product.id}>
                <td>{product.name}</td>
                <td>{money(product.price)}</td>
                <td>
                  <form onSubmit={(e) => update(e, product.id)}>
                    <input
                      key={quantity}
                      type="number"
                      name="quantity"
                      min={1}
                      max={20}
                      defaultValue={quantity}
                      aria-label={`Quantity for ${product.name}`}
                    />
                    <button className="plain">Update</button>
                  </form>
                </td>
                <td>{money(lineTotal)}</td>
                <td>
                  <button className="plain" onClick={() => change(`/cart/${product.id}`, "DELETE")}>Remove</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <form className="inline-form" onSubmit={applyPromo}>
        <label>
          Promo code
          <input name="code" required />
        </label>
        <button className="plain">Apply code</button>
      </form>
      <div className="totals">
        <p>Subtotal: {money(cart.subtotal)}</p>
        {cart.promo && <p>Discount ({cart.promo}): -{money(cart.discount)}</p>}
        <p><strong>Total: {money(cart.total)}</strong></p>
      </div>
      <Link to="/checkout">Go to checkout</Link>
    </>
  );
}
