import { Link } from 'react-router';
import type { Product } from '../../api/products.ts';
import { formatPrice } from '../../utils/formatPrice.ts';
import './ProductCard.css';

interface ProductCardProps {
  product: Product;
}

function ProductCard({ product }: ProductCardProps) {
  return (
    <article className="product-card">
      <Link to={`/detalle/${product.id}`} className="product-card__link">
        {product.imageUrl ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            className="product-card__image"
            loading="lazy"
          />
        ) : (
          <div className="product-card__image product-card__image--empty">
            Sin imagen
          </div>
        )}
        <div className="product-card__body">
          {product.brand && (
            <p className="product-card__brand">{product.brand}</p>
          )}
          <h2 className="product-card__name">{product.name}</h2>
          <p className="product-card__price">{formatPrice(product.price)}</p>
          {product.stock === 0 && (
            <p className="product-card__out-of-stock">Sin stock</p>
          )}
        </div>
      </Link>
    </article>
  );
}

export default ProductCard;
