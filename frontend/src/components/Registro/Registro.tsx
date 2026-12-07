import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { useAuth } from '../../auth/useAuth.ts';
import { errorMessage } from '../../utils/errorMessage.ts';
import { destinoDespuesDeIngresar } from '../../auth/redirect.ts';
import '../Login/Login.css';

// Mismas reglas que el backend (src/auth/password.ts).
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_BYTES = 72;

const camposIniciales = {
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  confirmacion: '',
};

function validar(campos: typeof camposIniciales): string {
  if (new TextEncoder().encode(campos.password).length > PASSWORD_MAX_BYTES) {
    return 'La contraseña es demasiado larga (máximo 72 caracteres sin acentos).';
  }
  if (campos.password !== campos.confirmacion) {
    return 'Las contraseñas no coinciden.';
  }
  return '';
}

function Registro() {
  const { usuario, registrarse } = useAuth();
  const location = useLocation();
  const [campos, setCampos] = useState(camposIniciales);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  if (usuario) {
    return <Navigate to={destinoDespuesDeIngresar(location.state)} replace />;
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target;
    setCampos((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const invalido = validar(campos);
    setError(invalido);
    if (invalido) {
      return;
    }
    setEnviando(true);
    try {
      await registrarse({
        firstName: campos.firstName.trim(),
        lastName: campos.lastName.trim(),
        email: campos.email.trim(),
        password: campos.password,
      });
    } catch (err) {
      setError(errorMessage(err));
      setEnviando(false);
    }
  }

  return (
    <section className="cuenta-container">
      <h2 className="tituloPagina">Crear cuenta</h2>

      <form className="cuenta-form" onSubmit={(e) => void handleSubmit(e)}>
        <div className="cuenta-fila">
          <label>
            Nombre
            <input
              name="firstName"
              autoComplete="given-name"
              required
              maxLength={50}
              value={campos.firstName}
              onChange={handleChange}
            />
          </label>
          <label>
            Apellido
            <input
              name="lastName"
              autoComplete="family-name"
              required
              maxLength={50}
              value={campos.lastName}
              onChange={handleChange}
            />
          </label>
        </div>
        <label>
          Email
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            value={campos.email}
            onChange={handleChange}
          />
        </label>
        <label>
          Contraseña
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={PASSWORD_MIN_LENGTH}
            value={campos.password}
            onChange={handleChange}
            aria-describedby="ayuda-password"
          />
          <small id="ayuda-password">
            Mínimo {PASSWORD_MIN_LENGTH} caracteres.
          </small>
        </label>
        <label>
          Repetir contraseña
          <input
            name="confirmacion"
            type="password"
            autoComplete="new-password"
            required
            value={campos.confirmacion}
            onChange={handleChange}
          />
        </label>

        {error && (
          <p className="cuenta-error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="btn-confirmar" disabled={enviando}>
          {enviando ? 'Creando cuenta...' : 'Crear cuenta'}
        </button>
      </form>

      <p className="cuenta-alternativa">
        ¿Ya tenés cuenta?{' '}
        <Link to="/ingresar" state={location.state as unknown}>
          Iniciá sesión
        </Link>
      </p>
    </section>
  );
}

export default Registro;
