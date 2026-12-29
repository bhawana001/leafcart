import { useEffect, useState } from "react";
import { Link, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { request, type Cart } from "./api";
import Account from "./pages/Account";
import CartPage from "./pages/Cart";
import Checkout from "./pages/Checkout";
import OrderPage from "./pages/Order";
import Orders from "./pages/Orders";
import Shop from "./pages/Shop";

export default function App() {
  const [email, setEmail] = useState<string | null>();
  const [cart, setCart] = useState<Cart>();
  const navigate = useNavigate();

  useEffect(() => {
    request<{ email: string | null }>("/me")
      .then((me) => {
        setEmail(me.email);
        return request<Cart>("/cart");
      })
      .then(setCart);
  }, []);

  if (email === undefined || !cart) return <main>Loading...</main>;

  const refreshCart = () => request<Cart>("/cart").then(setCart);
  const count = cart.items.reduce((sum, item) => sum + item.quantity, 0);

  async function logOut() {
    await request("/logout", "POST");
    setEmail(null);
    await refreshCart();
    navigate("/");
  }

  return (
    <>
      <header className="site-header">
        <Link className="brand" to="/">Leafcart</Link>
        <nav>
          <Link to="/">Shop</Link>
          <Link to="/cart">Cart ({count})</Link>
          {email ? (
            <>
              <Link to="/orders">My orders</Link>
              <span className="muted">{email}</span>
              <button className="plain" onClick={logOut}>Log out</button>
            </>
          ) : (
            <>
              <Link to="/login">Log in</Link>
              <Link to="/signup">Sign up</Link>
            </>
          )}
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Shop onCart={setCart} />} />
          <Route path="/cart" element={<CartPage cart={cart} onCart={setCart} />} />
          <Route path="/login" element={<Account key="login" mode="login" onSignIn={setEmail} />} />
          <Route path="/signup" element={<Account key="signup" mode="signup" onSignIn={setEmail} />} />
          <Route
            path="/checkout"
            element={email ? <Checkout cart={cart} onPlaced={refreshCart} /> : <Navigate to="/login?next=/checkout" replace />}
          />
          <Route path="/orders" element={email ? <Orders /> : <Navigate to="/login?next=/orders" replace />} />
          <Route path="/orders/:id" element={email ? <OrderPage /> : <Navigate to="/login?next=/orders" replace />} />
          <Route path="*" element={<h1>Page not found</h1>} />
        </Routes>
      </main>
    </>
  );
}
