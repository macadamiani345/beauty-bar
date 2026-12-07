import publicidadRB from '../../assets/img/carruselimg/publicidadRB.webp';
import publicidadABH from '../../assets/img/carruselimg/publicidadABH.webp';
import publicidadND from '../../assets/img/carruselimg/publicidadND.webp';
import publicidadRB2 from '../../assets/img/carruselimg/publicidadRB2.webp';
import './Carrusel.css';

function Carrusel() {
  return (
    <div className="carrusel">
      <ul>
        <li>
          <img src={publicidadRB} alt="Promoción de maquillaje Rare Beauty" />
        </li>
        <li>
          <img
            src={publicidadABH}
            alt="Promoción de maquillaje Anastasia Beverly Hills"
          />
        </li>
        <li>
          <img
            src={publicidadND}
            alt="Promoción de maquillaje Natasha Denona"
          />
        </li>
        <li>
          <img src={publicidadRB2} alt="Promoción de maquillaje Rare Beauty" />
        </li>
      </ul>
    </div>
  );
}

export default Carrusel;
