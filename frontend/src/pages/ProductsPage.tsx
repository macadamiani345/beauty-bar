import { useParams, useSearchParams } from 'react-router';
import { useCategories } from '../hooks/useCategories.ts';
import { useProducts } from '../hooks/useProducts.ts';
import Pagination from '../components/Pagination/Pagination.tsx';
import ProductGrid from '../components/ProductGrid/ProductGrid.tsx';
import SearchBar from '../components/SearchBar/SearchBar.tsx';
import './ProductsPage.css';

function parsePage(value: string | null): number {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

function ProductsPage() {
  const { categorySlug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const page = parsePage(searchParams.get('page'));
  const search = searchParams.get('q') ?? '';

  const { data: categories } = useCategories();
  const category = categories?.find((c) => c.slug === categorySlug);
  const title = categorySlug ? (category?.name ?? categorySlug) : 'Productos';

  const { data, isPending, isError, error, isPlaceholderData, refetch } =
    useProducts({ page, category: categorySlug, search });

  function updateParams(changes: { page?: number; q?: string }) {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(changes)) {
      if (value === undefined || value === '' || value === 1) {
        next.delete(key);
      } else {
        next.set(key, String(value));
      }
    }
    setSearchParams(next);
  }

  function handlePageChange(newPage: number) {
    updateParams({ page: newPage });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <section className="products-page">
      <header className="products-page__header">
        <h1>{title}</h1>
        <SearchBar
          key={search}
          initialValue={search}
          onSearch={(term) => updateParams({ q: term, page: 1 })}
        />
      </header>

      {isPending ? (
        <p className="products-page__status">Cargando productos…</p>
      ) : isError ? (
        <div className="products-page__status" role="alert">
          <p>No se pudieron cargar los productos: {error.message}</p>
          <button type="button" onClick={() => void refetch()}>
            Reintentar
          </button>
        </div>
      ) : data.data.length === 0 ? (
        <p className="products-page__status">
          {search
            ? `No hay productos que coincidan con "${search}".`
            : 'No hay productos en esta categoría.'}
        </p>
      ) : (
        <div
          className={isPlaceholderData ? 'products-page__results--stale' : ''}
          aria-busy={isPlaceholderData}
        >
          <p className="products-page__count">
            {data.meta.total}{' '}
            {data.meta.total === 1 ? 'producto' : 'productos'}
          </p>
          <ProductGrid products={data.data} />
          <Pagination
            page={data.meta.page}
            totalPages={data.meta.totalPages}
            onPageChange={handlePageChange}
          />
        </div>
      )}
    </section>
  );
}

export default ProductsPage;
