import { useState } from 'react';
import './ItemCount.css';

interface ItemCountProps {
  /** Máximo que se puede elegir (el stock menos lo que ya está en el carrito). */
  stock: number;
  initial?: number;
  onAdd: (cantidad: number) => void;
}

function ItemCount({ stock, initial = 1, onAdd }: ItemCountProps) {
  const [count, setCount] = useState(initial);
  // Si el máximo baja (por ejemplo, porque se agregó desde otra pestaña),
  // la cantidad elegida nunca lo supera.
  const cantidad = Math.max(1, Math.min(count, stock));

  return (
    <div className="item-count">
      <div className="controls">
        <button
          type="button"
          className="btn-count"
          onClick={() => setCount(cantidad - 1)}
          disabled={cantidad <= 1}
          aria-label="Disminuir cantidad"
        >
          -
        </button>
        <span className="count-display" aria-live="polite">
          {cantidad}
        </span>
        <button
          type="button"
          className="btn-count"
          onClick={() => setCount(cantidad + 1)}
          disabled={cantidad >= stock}
          aria-label="Aumentar cantidad"
        >
          +
        </button>
      </div>
      <button
        type="button"
        className="btn-add-to-cart"
        onClick={() => onAdd(cantidad)}
        disabled={stock === 0}
      >
        {stock === 0 ? 'Sin Stock' : 'Agregar al Carrito'}
      </button>
    </div>
  );
}

export default ItemCount;
