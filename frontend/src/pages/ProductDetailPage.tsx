import { Link, useParams } from 'react-router';
import { ApiError } from '../api/client.ts';
import { useProduct } from '../hooks/useProduct.ts';
import ProductDetail from '../components/ProductDetail/ProductDetail.tsx';
import './ProductDetailPage.css';

function ProductDetailPage() {
  const { productId = '' } = useParams();
  const { data: product, isPending, isError, error, refetch } =
    useProduct(productId);

  if (isPending) {
    return <p className="product-detail-page__status">Cargando producto…</p>;
  }

  if (isError) {
    // 400 (id que no es un UUID) y 404 (no existe o está inactivo) se ven
    // igual para quien compra: el producto no está.
    const notFound =
      error instanceof ApiError && (error.status === 404 || error.status === 400);

    return (
      <div className="product-detail-page__status" role="alert">
        {notFound ? (
          <>
            <h1>Producto no encontrado</h1>
            <p>El producto que buscás no existe o ya no está disponible.</p>
          </>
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

  return (
    <section>
      <Link to="/productos" className="product-detail-page__back">
        ← Volver a productos
      </Link>
      <ProductDetail product={product} />
    </section>
  );
}

export default ProductDetailPage;
