import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useCategories } from '../../hooks/useCategories.ts';
import { useProducts } from '../../hooks/useProducts.ts';
import ItemList from '../ItemList/ItemList.tsx';
import Cargando from '../Cargando/Cargando.tsx';
import Pagination from '../Pagination/Pagination.tsx';
import './ItemListContainer.css';

interface ItemListContainerProps {
  greeting?: string;
  /**
   * Catálogo completo: toma la categoría de la ruta y la página y la búsqueda
   * de la URL, y muestra paginación. Sin esto, muestra los últimos `limit`
   * productos agregados (por ejemplo, "Productos Nuevos" en el inicio).
   */
  catalogo?: boolean;
  showCategoryFilter?: boolean;
  limit?: number;
}

function parsePage(value: string | null): number {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

function ItemListContainer({
  greeting,
  catalogo = false,
  showCategoryFilter = false,
  limit = 10,
}: ItemListContainerProps) {
  const { categoryId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const categorySlug = catalogo ? categoryId : undefined;
  const search = catalogo ? (searchParams.get('q') ?? '') : '';
  const page = catalogo ? parsePage(searchParams.get('page')) : 1;

  // En el catálogo es el título de la página; en el inicio y el carrito, una sección.
  const Titulo = catalogo ? 'h1' : 'h2';
  const { data: categories } = useCategories();
  const { data, isPending, isError, error, isPlaceholderData, refetch } =
    useProducts({ page, limit, category: categorySlug, search });

  const categoryName =
    categories?.find((c) => c.slug === categorySlug)?.name ?? categorySlug;

  function getGreeting() {
    if (greeting) return greeting;
    if (search) return `Resultados para "${search}"`;
    if (categoryName) return `Colección: ${categoryName}`;
    return 'Nuestros Productos';
  }

  function handlePageChange(newPage: number) {
    const next = new URLSearchParams(searchParams);
    if (newPage === 1) {
      next.delete('page');
    } else {
      next.set('page', String(newPage));
    }
    setSearchParams(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <section className="alineacionProductos">
      <Titulo>{getGreeting()}</Titulo>

      {catalogo && (categorySlug || search) && (
        <div className="volver-container">
          <Link to="/productos" className="back-link">
            ← Volver a todos los productos
          </Link>
        </div>
      )}

      {showCategoryFilter && categories && (
        <div className="category-filter-container">
          <label htmlFor="category-select">Ver por categoría:</label>
          <select
            id="category-select"
            className="category-select"
            value={categorySlug ?? ''}
            onChange={(event) => {
              const slug = event.target.value;
              void navigate(slug ? `/categoria/${slug}` : '/productos');
            }}
          >
            <option value="">Todas</option>
            {categories.map((category) => (
              <option key={category.id} value={category.slug}>
                {category.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {isPending ? (
        <Cargando texto="Cargando productos..." />
      ) : isError ? (
        <div className="estado" role="alert">
          <p>No se pudieron cargar los productos: {error.message}</p>
          <button type="button" onClick={() => void refetch()}>
            Reintentar
          </button>
        </div>
      ) : data.data.length === 0 ? (
        <p className="estado">
          {search
            ? `No hay productos que coincidan con "${search}".`
            : 'No hay productos en esta categoría.'}
        </p>
      ) : (
        <div
          className={isPlaceholderData ? 'resultados-cargando' : undefined}
          aria-busy={isPlaceholderData}
        >
          <ItemList products={data.data} />
          {catalogo && (
            <Pagination
              page={data.meta.page}
              totalPages={data.meta.totalPages}
              onPageChange={handlePageChange}
            />
          )}
        </div>
      )}
    </section>
  );
}

export default ItemListContainer;
