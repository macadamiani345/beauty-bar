import { Link } from 'react-router';
import type { Product } from '../../api/products.ts';
import { formatPrice } from '../../utils/formatPrice.ts';
import AddToCart from '../AddToCart/AddToCart.tsx';
import './ProductDetail.css';

interface ProductDetailProps {
  product: Product;
}

function ProductDetail({ product }: ProductDetailProps) {
  return (
    <article className="product-detail">
      {product.imageUrl ? (
        <img
          src={product.imageUrl}
          alt={product.name}
          className="product-detail__image"
        />
      ) : (
        <div className="product-detail__image product-detail__image--empty">
          Sin imagen
        </div>
      )}

      <div className="product-detail__info">
        {product.brand && (
          <p className="product-detail__brand">{product.brand}</p>
        )}
        <h1 className="product-detail__name">{product.name}</h1>
        <p className="product-detail__price">{formatPrice(product.price)}</p>

        <p className="product-detail__stock">
          {product.stock > 0
            ? `${product.stock} ${product.stock === 1 ? 'unidad disponible' : 'unidades disponibles'}`
            : 'Sin stock'}
        </p>

        <AddToCart product={product} />

        {product.description && (
          <p className="product-detail__description">{product.description}</p>
        )}

        {product.categories.length > 0 && (
          <ul className="product-detail__categories" aria-label="Categorías">
            {product.categories.map((category) => (
              <li key={category.id}>
                <Link
                  to={`/categoria/${category.slug}`}
                  className="product-detail__category"
                >
                  {category.name}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}

export default ProductDetail;
