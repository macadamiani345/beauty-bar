import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link } from 'react-router';
import type { Product, UpdateProductData } from '../../api/admin.ts';
import { useAdjustStock, useUpdateProduct } from '../../hooks/useAdmin.ts';
import { errorMessage } from '../../utils/errorMessage.ts';
import { formatPrice } from '../../utils/formatPrice.ts';

/** Stock desde el que se avisa que conviene reponer. */
export const STOCK_BAJO = 5;

const PRECIO_MAXIMO = 99_999_999.99;

interface Mensaje {
  tipo: 'ok' | 'error';
  texto: string;
}

interface Borrador {
  name: string;
  brand: string;
  price: string;
  isActive: boolean;
}

function borradorDe(product: Product): Borrador {
  return {
    name: product.name,
    brand: product.brand ?? '',
    price: String(product.price),
    isActive: product.isActive,
  };
}

/** Valida el borrador y devuelve solo los campos que cambiaron. */
function cambios(
  product: Product,
  borrador: Borrador,
): UpdateProductData | string {
  const name = borrador.name.trim();
  const brand = borrador.brand.trim();
  const price = Number(borrador.price.replace(',', '.'));

  if (!name) return 'Completá el nombre.';
  if (name.length > 120) return 'El nombre puede tener hasta 120 caracteres.';
  if (brand.length > 60) return 'La marca puede tener hasta 60 caracteres.';
  if (!brand && product.brand) return 'Completá la marca.';
  if (
    !Number.isFinite(price) ||
    price <= 0 ||
    price > PRECIO_MAXIMO ||
    Math.round(price * 100) !== price * 100
  ) {
    return 'El precio tiene que ser mayor a 0 y tener hasta 2 decimales.';
  }

  const data: UpdateProductData = {};
  if (name !== product.name) data.name = name;
  if (brand !== (product.brand ?? '')) data.brand = brand;
  if (price !== product.price) data.price = price;
  if (borrador.isActive !== product.isActive) data.isActive = borrador.isActive;
  return data;
}

function FilaProducto({ product }: { product: Product }) {
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [ajuste, setAjuste] = useState('');
  const [mensaje, setMensaje] = useState<Mensaje | null>(null);
  const actualizar = useUpdateProduct();
  const ajustarStock = useAdjustStock();
  const ocupado = actualizar.isPending || ajustarStock.isPending;

  function editar() {
    setMensaje(null);
    setBorrador(borradorDe(product));
  }

  function cancelar() {
    setBorrador(null);
    setMensaje(null);
  }

  function guardar(event?: FormEvent) {
    event?.preventDefault();
    if (!borrador || ocupado) return;
    const data = cambios(product, borrador);
    if (typeof data === 'string') {
      setMensaje({ tipo: 'error', texto: data });
      return;
    }
    if (Object.keys(data).length === 0) {
      setBorrador(null);
      return;
    }
    actualizar.mutate(
      { id: product.id, data },
      {
        onSuccess: () => {
          setBorrador(null);
          setMensaje({ tipo: 'ok', texto: 'Cambios guardados.' });
        },
        onError: (error) =>
          setMensaje({ tipo: 'error', texto: errorMessage(error) }),
      },
    );
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') cancelar();
    if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
      guardar(event);
    }
  }

  function aplicarStock(delta: number) {
    if (ocupado) return;
    if (!Number.isInteger(delta) || delta === 0) {
      setMensaje({
        tipo: 'error',
        texto: 'Escribí cuántas unidades sumar (10) o restar (-3).',
      });
      return;
    }
    if (product.stock + delta < 0) {
      setMensaje({
        tipo: 'error',
        texto: `No se pueden restar ${-delta}: hay ${product.stock} en stock.`,
      });
      return;
    }
    ajustarStock.mutate(
      { id: product.id, delta },
      {
        onSuccess: (actualizado) => {
          setAjuste('');
          setMensaje({
            tipo: 'ok',
            texto: `Stock actualizado: ${actualizado.stock}.`,
          });
        },
        onError: (error) =>
          setMensaje({ tipo: 'error', texto: errorMessage(error) }),
      },
    );
  }

  function handleAjuste(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    aplicarStock(Number(ajuste));
  }

  const stockClase =
    product.stock === 0
      ? 'admin-stock--agotado'
      : product.stock <= STOCK_BAJO
        ? 'admin-stock--bajo'
        : '';

  return (
    <tr
      className={product.isActive ? undefined : 'admin-fila--inactiva'}
      onKeyDown={borrador ? handleKeyDown : undefined}
    >
      <td className="admin-col-producto">
        <div className="admin-producto">
          {product.imageUrl ? (
            <img src={product.imageUrl} alt="" width="48" height="48" />
          ) : (
            <span className="admin-sin-imagen" aria-hidden="true" />
          )}
          {borrador ? (
            <div className="admin-campos">
              <label>
                <span>Nombre</span>
                <input
                  value={borrador.name}
                  maxLength={120}
                  autoFocus
                  onChange={(e) =>
                    setBorrador({ ...borrador, name: e.target.value })
                  }
                />
              </label>
              <label>
                <span>Marca</span>
                <input
                  value={borrador.brand}
                  maxLength={60}
                  onChange={(e) =>
                    setBorrador({ ...borrador, brand: e.target.value })
                  }
                />
              </label>
            </div>
          ) : (
            <div>
              <Link to={`/detalle/${product.id}`} className="admin-nombre">
                {product.name}
              </Link>
              <p className="admin-detalle">
                {[product.brand, ...product.categories.map((c) => c.name)]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
          )}
        </div>
      </td>

      <td data-label="Precio">
        {borrador ? (
          <label className="admin-campo-precio">
            <span className="visually-hidden">Precio</span>
            <input
              inputMode="decimal"
              value={borrador.price}
              onChange={(e) =>
                setBorrador({ ...borrador, price: e.target.value })
              }
            />
          </label>
        ) : (
          formatPrice(product.price)
        )}
      </td>

      <td data-label="Stock">
        <div className="admin-stock">
          <button
            type="button"
            onClick={() => aplicarStock(-1)}
            disabled={ocupado || product.stock === 0}
            aria-label={`Restar 1 al stock de ${product.name}`}
          >
            −
          </button>
          <span className={`admin-stock__valor ${stockClase}`}>
            {product.stock}
          </span>
          <button
            type="button"
            onClick={() => aplicarStock(1)}
            disabled={ocupado}
            aria-label={`Sumar 1 al stock de ${product.name}`}
          >
            +
          </button>
        </div>
        <form className="admin-ajuste" onSubmit={handleAjuste}>
          <input
            type="number"
            step="1"
            placeholder="±"
            value={ajuste}
            onChange={(e) => setAjuste(e.target.value)}
            aria-label={`Unidades a sumar o restar al stock de ${product.name}`}
          />
          <button type="submit" disabled={ocupado || ajuste === ''}>
            Ajustar
          </button>
        </form>
      </td>

      <td data-label="Estado">
        {borrador ? (
          <label className="admin-check">
            <input
              type="checkbox"
              checked={borrador.isActive}
              onChange={(e) =>
                setBorrador({ ...borrador, isActive: e.target.checked })
              }
            />
            Visible en la tienda
          </label>
        ) : (
          <span
            className={`admin-badge ${product.isActive ? 'admin-badge--activo' : ''}`}
          >
            {product.isActive ? 'Activo' : 'Oculto'}
          </span>
        )}
      </td>

      <td className="admin-col-acciones">
        <div className="admin-acciones">
          {borrador ? (
            <>
              <button
                type="button"
                className="admin-btn admin-btn--principal"
                onClick={() => guardar()}
                disabled={ocupado}
              >
                {actualizar.isPending ? 'Guardando...' : 'Guardar'}
              </button>
              <button
                type="button"
                className="admin-btn"
                onClick={cancelar}
                disabled={ocupado}
              >
                Cancelar
              </button>
            </>
          ) : (
            <button
              type="button"
              className="admin-btn"
              onClick={editar}
              aria-label={`Editar ${product.name}`}
            >
              Editar
            </button>
          )}
          {mensaje && (
            <p
              className={`admin-mensaje admin-mensaje--${mensaje.tipo}`}
              role={mensaje.tipo === 'error' ? 'alert' : 'status'}
            >
              {mensaje.texto}
            </p>
          )}
        </div>
      </td>
    </tr>
  );
}

export default FilaProducto;
