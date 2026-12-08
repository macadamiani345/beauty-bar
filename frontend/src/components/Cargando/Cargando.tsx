import { useEffect, useState } from 'react';

/** Después de este tiempo se avisa que el servidor puede estar despertando. */
export const DEMORA_AVISO_MS = 5000;

interface CargandoProps {
  texto: string;
}

/**
 * Mensaje de carga. El backend está en un plan gratuito que se duerme sin
 * tráfico y tarda hasta un minuto en despertar: si la carga se demora, se
 * explica por qué, para que no parezca que la página se colgó.
 */
function Cargando({ texto }: CargandoProps) {
  const [demorado, setDemorado] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setDemorado(true), DEMORA_AVISO_MS);
    return () => clearTimeout(id);
  }, []);

  return (
    <div className="estado" role="status">
      <p>{texto}</p>
      {demorado && (
        <p className="estado-demora">
          El servidor se está despertando: puede tardar hasta un minuto.
        </p>
      )}
    </div>
  );
}

export default Cargando;
