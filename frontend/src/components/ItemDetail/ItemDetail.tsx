import { useState } from 'react';
import { Link } from 'react-router';
import type { Product } from '../../api/products.ts';
import { useCart } from '../../cart/useCart.ts';
import { formatPrice } from '../../utils/formatPrice.ts';
import ItemCount from '../ItemCount/ItemCount.tsx';
import './ItemDetail.css';

interface ItemDetailProps {
  product: Product;
}

function ItemDetail({ product }: ItemDetailProps) {
  const { agregarProducto, cantidadEnCarrito } = useCart();
  const [cantidadAgregada, setCantidadAgregada] = useState(0);

  const mainCategory = product.categories[0];
  const disponible = product.stock - cantidadEnCarrito(product.id);

  function handleAdd(cantidad: number) {
    agregarProducto(product, cantidad);
    setCantidadAgregada(cantidad);
  }

  return (
    <div className="container-detalle">
      {mainCategory ? (
        <Link to={`/categoria/${mainCategory.slug}`} className="btn-volver">
          ← Volver a la categoría {mainCategory.name}
        </Link>
      ) : (
        <Link to="/productos" className="btn-volver">
          ← Volver a los productos
        </Link>
      )}

      <div className="detalle-wrapper">
        <div className="detalle-imagen">
          {product.imageUrl ? (
            <img src={product.imageUrl} alt={product.name} />
          ) : (
            <div className="detalle-sin-imagen">Sin imagen</div>
          )}
        </div>
        <div className="detalle-info">
          <span>{product.brand}</span>

          <h1 className="nombre">{product.name}</h1>

          <p className="precio">{formatPrice(product.price)}</p>

          <p className="descripcion">
            {product.description ?? 'Descripción detallada próximamente...'}
          </p>

          <hr className="divisor" />

          <div className="contenedor-boton">
            {cantidadAgregada > 0 ? (
              <div className="agregado">
                <p className="agregado-mensaje">
                  ✓ Producto agregado al carrito
                </p>
                <Link to="/carrito" className="btn-ir-carrito">
                  Ir al Carrito
                </Link>
                <Link to="/productos" className="btn-seguir-comprando">
                  Seguir Comprando
                </Link>
              </div>
            ) : product.stock > 0 && disponible <= 0 ? (
              <div className="agregado">
                <p>Ya tenés en el carrito todo el stock disponible.</p>
                <Link to="/carrito" className="btn-ir-carrito">
                  Ir al Carrito
                </Link>
              </div>
            ) : (
              <ItemCount stock={Math.max(disponible, 0)} onAdd={handleAdd} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default ItemDetail;
