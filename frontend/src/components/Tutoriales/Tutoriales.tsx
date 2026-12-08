import './Tutoriales.css';

const tutoriales = [
  {
    videoId: 'fB1uhbBGUG0',
    texto:
      'Aprende a maquillarte con Selena Gómez y los productos de su marca Rare Beauty',
  },
  {
    videoId: 'CgRlC8DsOdQ',
    texto:
      '¿No sabes cómo maquillarte los ojos? Mario te lo enseña muy rápido con sus productos',
  },
  {
    videoId: '-2eQD-CGu2I',
    texto: 'Aprende a maquillarte con los productos de Charlotte Tilbury',
  },
  {
    videoId: 'WNLOv6wm-0I',
    texto: 'Hazte un maquillaje para la universidad en menos de 5 minutos',
  },
  {
    videoId: '38fS5BrDxQU',
    texto:
      '¿Conoces los diferentes tipos de rubores? Aprende cuales son y como aplicarlos',
  },
  {
    videoId: 'u283rUo_Rw4',
    texto:
      '¿Quieres tener un maquillaje glowy? Aprende a resaltar los puntos en tu rostro para obtenerlo',
  },
];

function Tutoriales() {
  return (
    <section className="contenedorTutoriales aparecerArriba">
      <h1 className="visually-hidden">Tutoriales de maquillaje</h1>
      {tutoriales.map(({ videoId, texto }) => (
        <div key={videoId} className="grid video">
          <iframe
            width="350"
            height="250"
            src={`https://www.youtube.com/embed/${videoId}`}
            title={texto}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
            loading="lazy"
          ></iframe>
          <p>{texto}</p>
        </div>
      ))}
    </section>
  );
}

export default Tutoriales;
