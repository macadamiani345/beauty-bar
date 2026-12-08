import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// Sin globals de Vitest, Testing Library no limpia el DOM sola.
afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});

// Los avisos de SweetAlert2 (toasts y confirmaciones) se reemplazan por un
// mock: cada test decide qué responde la persona en una confirmación.
vi.mock('sweetalert2', () => ({
  default: {
    fire: vi.fn(() => Promise.resolve({ isConfirmed: false })),
  },
}));
