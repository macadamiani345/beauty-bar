import { useParams } from 'react-router';

function ProductsPage() {
  const { categorySlug } = useParams();

  return (
    <section>
      <h1>{categorySlug ? `Categoría: ${categorySlug}` : 'Productos'}</h1>
    </section>
  );
}

export default ProductsPage;
