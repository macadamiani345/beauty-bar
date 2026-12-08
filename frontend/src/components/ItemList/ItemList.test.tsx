import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { producto } from '../../test/fixtures.ts';
import { renderConProviders } from '../../test/render.tsx';
import ItemList from './ItemList.tsx';

const productos = [
  producto(),
  producto({
    id: 'p-2',
    name: 'Base líquida mate',
    brand: 'Dior Beauty',
    price: 45000,
    imageUrl: null,
  }),
];

/** Precio como lo muestra la tienda (es-AR usa un espacio que no corta). */
const precio = (texto: string) => texto.replace(/\u00a0/g, ' ');

describe('ItemList', () => {
  it('muestra una tarjeta por producto con marca, nombre y precio', () => {
    renderConProviders(<ItemList products={productos} />);

    const nombres = screen.getAllByRole('link', { name: /rubor|base/i });
    expect(nombres.map((l) => l.textContent)).toContain('Rubor líquido rosa');
    expect(screen.getByText('Rare Beauty')).toBeInTheDocument();
    expect(screen.getByText('Dior Beauty')).toBeInTheDocument();
    expect(
      screen.getAllByText((_, el) =>
        el?.className === 'precio'
          ? precio(el.textContent) === '$ 36.500'
          : false,
      ),
    ).toHaveLength(1);
  });

  it('la imagen y el nombre llevan a la página de detalle', () => {
    renderConProviders(<ItemList products={productos} />);

    const links = screen.getAllByRole('link', { name: 'Rubor líquido rosa' });
    expect(links).toHaveLength(2);
    for (const link of links) {
      expect(link).toHaveAttribute('href', '/detalle/p-1');
    }
  });

  it('usa el nombre como texto alternativo de la imagen', () => {
    renderConProviders(<ItemList products={productos} />);

    expect(
      screen.getByRole('img', { name: 'Rubor líquido rosa' }),
    ).toHaveAttribute('src', 'https://example.com/rubor.jpg');
    // El producto sin imagen muestra un aviso en lugar de una imagen rota.
    expect(screen.getByText('Sin imagen')).toBeInTheDocument();
  });

  it('agrega el producto al carrito', async () => {
    const user = userEvent.setup();
    renderConProviders(<ItemList products={productos} />);

    const [primero] = screen.getAllByRole('button', {
      name: 'Agregar al Carrito',
    });
    await user.click(primero);

    expect(JSON.parse(localStorage.getItem('beautybar:cart') ?? '[]')).toEqual([
      expect.objectContaining({ id: 'p-1', quantity: 1 }),
    ]);
  });

  it('un producto sin stock no se puede agregar', () => {
    renderConProviders(<ItemList products={[producto({ stock: 0 })]} />);

    expect(screen.getByRole('button', { name: 'Sin Stock' })).toBeDisabled();
  });

  it('deshabilita el botón cuando el carrito ya tiene todo el stock', async () => {
    const user = userEvent.setup();
    const { container } = renderConProviders(
      <ItemList products={[producto({ stock: 2 })]} />,
    );
    const boton = within(container).getByRole('button', {
      name: 'Agregar al Carrito',
    });

    await user.click(boton);
    expect(boton).toBeEnabled();
    await user.click(boton);
    expect(boton).toBeDisabled();
  });

  it('sin productos no muestra tarjetas', () => {
    renderConProviders(<ItemList products={[]} />);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
