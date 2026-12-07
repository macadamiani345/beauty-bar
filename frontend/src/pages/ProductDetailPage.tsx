import { useParams } from 'react-router';

function ProductDetailPage() {
  const { productId } = useParams();

  return (
    <section>
      <h1>Detalle del producto</h1>
      <p>{productId}</p>
    </section>
  );
}

export default ProductDetailPage;
