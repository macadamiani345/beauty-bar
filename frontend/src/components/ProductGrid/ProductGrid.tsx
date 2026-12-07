import type { Product } from '../../api/products.ts';
import ProductCard from '../ProductCard/ProductCard.tsx';
import './ProductGrid.css';

interface ProductGridProps {
  products: Product[];
}

function ProductGrid({ products }: ProductGridProps) {
  return (
    <div className="product-grid">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}

export default ProductGrid;
