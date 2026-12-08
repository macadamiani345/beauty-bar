import { Link } from 'react-router';
import type { Product } from '../../api/products.ts';
import { useCart } from '../../cart/useCart.ts';
import { formatPrice } from '../../utils/formatPrice.ts';
import Button from '../Button/Button.tsx';
import './Item.css';

interface ItemProps {
  product: Product;
}

function Item({ product }: ItemProps) {
  const { agregarProducto, cantidadEnCarrito } = useCart();
  const sinStock = product.stock === 0;
  const topeAlcanzado = cantidadEnCarrito(product.id) >= product.stock;

  return (
    <div className="item">
      <Link to={`/detalle/${product.id}`}>
        {product.imageUrl ? (
          <img src={product.imageUrl} alt={product.name} loading="lazy" />
        ) : (
          <div className="item-sin-imagen">Sin imagen</div>
        )}
      </Link>

      <p className="marca">{product.brand}</p>
      <p className="nombre">
        <Link to={`/detalle/${product.id}`}>{product.name}</Link>
      </p>
      <p className="precio">{formatPrice(product.price)}</p>

      <Button
        onClick={() => agregarProducto(product, 1)}
        disabled={sinStock || topeAlcanzado}
      >
        {sinStock ? 'Sin Stock' : 'Agregar al Carrito'}
      </Button>
    </div>
  );
}

export default Item;
