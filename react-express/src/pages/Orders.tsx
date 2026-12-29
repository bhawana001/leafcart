import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { money, request, type Order } from "../api";

export default function Orders() {
  const [orders, setOrders] = useState<Order[]>();

  useEffect(() => {
    request<Order[]>("/orders").then(setOrders);
  }, []);

  if (!orders) return <p>Loading...</p>;

  return (
    <>
      <h1>My orders</h1>
      {orders.length === 0 ? (
        <p>You have no orders yet.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Order</th><th>Delivery date</th><th>Total</th><th>Status</th></tr></thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td><Link to={`/orders/${order.id}`}>#{order.id}</Link></td>
                  <td>{order.deliveryDate}</td>
                  <td>{money(order.total)}</td>
                  <td>{order.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
