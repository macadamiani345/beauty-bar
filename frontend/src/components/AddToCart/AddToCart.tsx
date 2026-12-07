import { useState } from 'react';
import { Link } from 'react-router';
import type { Product } from '../../api/products.ts';
import { useCart } from '../../cart/useCart.ts';
import QuantitySelector from '../QuantitySelector/QuantitySelector.tsx';
import './AddToCart.css';

interface AddToCartProps {
  product: Product;
}

function AddToCart({ product }: AddToCartProps) {
  const { addItem, getQuantity } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  const inCart = getQuantity(product.id);
  // Lo que se puede sumar sin pasarse del stock, contando lo que ya está.
  const available = product.stock - inCart;
  const selected = Math.min(quantity, Math.max(available, 1));

  if (product.stock === 0) {
    return <p className="add-to-cart__note">Este producto no tiene stock.</p>;
  }

  function handleAdd() {
    addItem(product, selected);
    setQuantity(1);
    setAdded(true);
  }

  return (
    <div className="add-to-cart">
      {available > 0 ? (
        <div className="add-to-cart__controls">
          <QuantitySelector
            value={selected}
            max={available}
            onIncrease={() => {
              setQuantity(selected + 1);
              setAdded(false);
            }}
            onDecrease={() => {
              setQuantity(selected - 1);
              setAdded(false);
            }}
            label={product.name}
          />
          <button type="button" className="add-to-cart__button" onClick={handleAdd}>
            Agregar al carrito
          </button>
        </div>
      ) : (
        <p className="add-to-cart__note">
          Ya tenés en el carrito todo el stock disponible.
        </p>
      )}

      {inCart > 0 && (
        <p className="add-to-cart__note" role="status">
          {added ? '¡Agregado! ' : ''}
          Tenés {inCart} {inCart === 1 ? 'unidad' : 'unidades'} en el carrito.{' '}
          <Link to="/carrito">Ver carrito</Link>
        </p>
      )}
    </div>
  );
}

export default AddToCart;
