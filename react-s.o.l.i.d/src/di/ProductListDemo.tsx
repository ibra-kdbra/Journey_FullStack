import { useEffect, useState } from "react";
import { useProductRepository } from "./ServicesContext";
import type { Product } from "./interfaces/IProductRepository";

/**
 * Demo consumer of the DI container: it depends on IProductRepository only,
 * so tests can swap in ProductRepositoryInMemory via <ServicesProvider customServices>.
 */
export function ProductListDemo() {
  const repository = useProductRepository();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    repository
      .findAll()
      .then((items) => !cancelled && setProducts(items))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [repository]);

  if (failed) return <p>Could not load products.</p>;
  if (!products) return <p>Loading products...</p>;
  return (
    <ul>
      {products.map((p) => (
        <li key={p.id}>
          {p.title} - ${p.price}
        </li>
      ))}
    </ul>
  );
}
