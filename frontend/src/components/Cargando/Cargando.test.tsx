import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Cargando, { DEMORA_AVISO_MS } from './Cargando.tsx';

describe('Cargando', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('muestra el texto de carga', () => {
    render(<Cargando texto="Cargando productos..." />);

    expect(screen.getByRole('status')).toHaveTextContent(
      'Cargando productos...',
    );
    expect(screen.queryByText(/despertando/)).not.toBeInTheDocument();
  });

  it('si tarda, avisa que el servidor puede estar despertando', async () => {
    render(<Cargando texto="Cargando productos..." />);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(DEMORA_AVISO_MS);
    });

    expect(
      screen.getByText(
        'El servidor se está despertando: puede tardar hasta un minuto.',
      ),
    ).toBeInTheDocument();
  });
});
