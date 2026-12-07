import gifTendencias from '../../assets/gif/tendencias.gif';
import Form from '../Form/Form.tsx';
import './Extras.css';

function Extras() {
  return (
    <section className="extras">
      <img
        src={gifTendencias}
        alt="GIF promocional de tendencias de maquillaje"
        width="1115"
        height="554"
        className="aparecerIzquierda"
      />
      <div className="contenedorTexto aparecerDerecha">
        <h2>¡Obtén un 20% de descuento en tu primera compra!</h2>
        <Form />
      </div>
    </section>
  );
}

export default Extras;
