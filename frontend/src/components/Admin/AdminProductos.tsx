import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import type { AdminProductFilters } from '../../api/admin.ts';
import { useAdminProducts } from '../../hooks/useAdmin.ts';
import { useCategories } from '../../hooks/useCategories.ts';
import { errorMessage } from '../../utils/errorMessage.ts';
import Cargando from '../Cargando/Cargando.tsx';
import Pagination from '../Pagination/Pagination.tsx';
import FilaProducto, { STOCK_BAJO } from './FilaProducto.tsx';
import { parsePage, withParam } from './adminParams.ts';

const PAGE_SIZE = 10;

function AdminProductos() {
  const [searchParams, setSearchParams] = useSearchParams();
  const busqueda = searchParams.get('q') ?? '';
  const categoria = searchParams.get('categoria') ?? '';
  const estado = searchParams.get('estado') ?? '';
  const stockBajo = searchParams.get('stock') === 'bajo';
  const page = parsePage(searchParams.get('page'));
  const [texto, setTexto] = useState(busqueda);

  const filtros: AdminProductFilters = {
    page,
    limit: PAGE_SIZE,
    search: busqueda || undefined,
    category: categoria || undefined,
    isActive:
      estado === 'activos'
        ? 'true'
        : estado === 'ocultos'
          ? 'false'
          : undefined,
    maxStock: stockBajo ? STOCK_BAJO : undefined,
  };
  const { data: categorias } = useCategories();
  const { data, isPending, isError, error, isPlaceholderData, refetch } =
    useAdminProducts(filtros);

  const setFiltro = (key: string, value: string) =>
    setSearchParams(withParam(searchParams, key, value));

  function handleBuscar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFiltro('q', texto.trim());
  }

  return (
    <div className="admin-seccion">
      <div className="admin-filtros">
        <form role="search" onSubmit={handleBuscar}>
          <label>
            <span>Buscar</span>
            <input
              type="search"
              value={texto}
              placeholder="Nombre del producto"
              onChange={(e) => setTexto(e.target.value)}
            />
          </label>
          <button type="submit" className="admin-btn">
            Buscar
          </button>
        </form>
        <label>
          <span>Categoría</span>
          <select
            value={categoria}
            onChange={(e) => setFiltro('categoria', e.target.value)}
          >
            <option value="">Todas</option>
            {categorias?.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Estado</span>
          <select
            value={estado}
            onChange={(e) => setFiltro('estado', e.target.value)}
          >
            <option value="">Todos</option>
            <option value="activos">Activos</option>
            <option value="ocultos">Ocultos</option>
          </select>
        </label>
        <label className="admin-check">
          <input
            type="checkbox"
            checked={stockBajo}
            onChange={(e) => setFiltro('stock', e.target.checked ? 'bajo' : '')}
          />
          Stock bajo (hasta {STOCK_BAJO})
        </label>
      </div>

      {isPending ? (
        <Cargando texto="Cargando productos..." />
      ) : isError ? (
        <div className="estado" role="alert">
          <p>No se pudieron cargar los productos.</p>
          <p>{errorMessage(error)}</p>
          <button type="button" onClick={() => void refetch()}>
            Reintentar
          </button>
        </div>
      ) : data.data.length === 0 ? (
        <p className="estado">No hay productos con estos filtros.</p>
      ) : (
        <>
          <p className="admin-total" aria-live="polite">
            {data.meta.total} {data.meta.total === 1 ? 'producto' : 'productos'}
          </p>
          <div className="admin-tabla-contenedor" aria-busy={isPlaceholderData}>
            <table className="admin-tabla">
              <thead>
                <tr>
                  <th scope="col">Producto</th>
                  <th scope="col">Precio</th>
                  <th scope="col">Stock</th>
                  <th scope="col">Estado</th>
                  <th scope="col">
                    <span className="visually-hidden">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.data.map((product) => (
                  <FilaProducto key={product.id} product={product} />
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={page}
            totalPages={data.meta.totalPages}
            onPageChange={(p) => setFiltro('page', p === 1 ? '' : String(p))}
          />
        </>
      )}
    </div>
  );
}

export default AdminProductos;
