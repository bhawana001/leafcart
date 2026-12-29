import { useEffect, useState, type FormEvent } from "react";
import { money, request, type Cart, type Product } from "../api";

const categories = ["Indoor", "Outdoor", "Herbs", "Accessories"];

export default function Shop({ onCart }: { onCart: (cart: Cart) => void }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let stale = false;
    request<Product[]>(`/products?${query}`).then((list) => {
      if (!stale) setProducts(list);
    });
    return () => {
      stale = true;
    };
  }, [query]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setQuery(new URLSearchParams({ q: String(form.get("q")), category: String(form.get("category")) }).toString());
  }

  async function add(product: Product) {
    onCart(await request<Cart>("/cart", "POST", { productId: product.id }));
    setMessage(`${product.name} added to cart.`);
  }

  return (
    <>
      <h1>Plants and pots</h1>
      <form className="filters" onSubmit={search}>
        <label>
          Search
          <input type="search" name="q" />
        </label>
        <label>
          Category
          <select name="category">
            <option value="">All</option>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <button>Apply</button>
      </form>
      <p className="notice" role="status">{message}</p>
      {products.length === 0 && <p>No products found.</p>}
      <ul className="product-grid">
        {products.map((product) => (
          <li className="product" key={product.id}>
            <h2>{product.name}</h2>
            <p className="muted">{product.category}</p>
            <p>{money(product.price)}</p>
            <button disabled={!product.inStock} onClick={() => add(product)}>
              {product.inStock ? "Add to cart" : "Sold out"}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
