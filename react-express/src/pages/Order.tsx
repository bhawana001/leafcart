import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { money, request, type Order } from "../api";

export default function OrderPage() {
  const { id } = useParams();
  const [order, setOrder] = useState<Order>();
  const [error, setError] = useState("");

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    async function load() {
      try {
        const latest = await request<Order>(`/orders/${id}`);
        if (stopped) return;
        setOrder(latest);
        if (latest.status === "Processing") timer = setTimeout(load, 1000);
      } catch (e) {
        if (!stopped) setError((e as Error).message);
      }
    }
    load();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [id]);

  async function cancel() {
    if (!window.confirm("Cancel this order?")) return;
    setOrder(await request<Order>(`/orders/${id}/cancel`, "POST"));
  }

  if (error) return <p className="error" role="alert">{error}</p>;
  if (!order) return <p>Loading...</p>;

  return (
    <>
      <h1>Order #{order.id}</h1>
      <p role="status">Status: <strong>{order.status}</strong></p>
      <ul>
        {order.lines.map((line) => (
          <li key={line.name}>{line.quantity} x {line.name} ({money(line.price * line.quantity)})</li>
        ))}
      </ul>
      {order.discount > 0 && <p>Discount: -{money(order.discount)}</p>}
      <p><strong>Total: {money(order.total)}</strong></p>
      <p>Delivering to {order.name}, {order.address}, {order.postcode} on {order.deliveryDate}</p>
      {order.status !== "Cancelled" && <button className="plain" onClick={cancel}>Cancel order</button>}
      <p><Link to="/orders">All orders</Link></p>
    </>
  );
}
