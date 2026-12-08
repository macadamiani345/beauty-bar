import { Link, useParams } from 'react-router';
import { ApiError } from '../../api/client.ts';
import { useProduct } from '../../hooks/useProduct.ts';
import ItemDetail from '../ItemDetail/ItemDetail.tsx';
import Cargando from '../Cargando/Cargando.tsx';

function ItemDetailContainer() {
  const { itemId = '' } = useParams();
  const {
    data: product,
    isPending,
    isError,
    error,
    refetch,
  } = useProduct(itemId);

  if (isPending) {
    return <Cargando texto="Cargando producto..." />;
  }

  if (isError) {
    // 400 (id que no es un UUID) y 404 (no existe o está inactivo) se ven
    // igual para quien compra: el producto no está.
    const noEncontrado =
      error instanceof ApiError &&
      (error.status === 404 || error.status === 400);

    return (
      <div className="estado" role="alert">
        {noEncontrado ? (
          <p>El producto que buscás no existe o ya no está disponible.</p>
        ) : (
          <>
            <p>No se pudo cargar el producto: {error.message}</p>
            <button type="button" onClick={() => void refetch()}>
              Reintentar
            </button>
          </>
        )}
        <p>
          <Link to="/productos">Ver todos los productos</Link>
        </p>
      </div>
    );
  }

  // La key reinicia el estado ("agregado al carrito") al pasar a otro producto.
  return <ItemDetail key={product.id} product={product} />;
}

export default ItemDetailContainer;
