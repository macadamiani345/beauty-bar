import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { useAuth } from '../../auth/useAuth.ts';
import { errorMessage } from '../../utils/errorMessage.ts';
import { destinoDespuesDeIngresar } from '../../auth/redirect.ts';
import './Login.css';

function Login() {
  const { usuario, iniciarSesion } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  // Con la sesión iniciada (o recién iniciada) no tiene sentido mostrar el formulario.
  if (usuario) {
    return <Navigate to={destinoDespuesDeIngresar(location.state)} replace />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setEnviando(true);
    try {
      await iniciarSesion({ email: email.trim(), password });
    } catch (err) {
      setError(errorMessage(err));
      setEnviando(false);
    }
  }

  return (
    <section className="cuenta-container">
      <h1 className="tituloPagina">Iniciar sesión</h1>

      <form className="cuenta-form" onSubmit={(e) => void handleSubmit(e)}>
        <label>
          Email
          <input
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label>
          Contraseña
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>

        {error && (
          <p className="cuenta-error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="btn-confirmar" disabled={enviando}>
          {enviando ? 'Ingresando...' : 'Ingresar'}
        </button>
      </form>

      <p className="cuenta-alternativa">
        ¿No tenés cuenta?{' '}
        <Link to="/registro" state={location.state as unknown}>
          Creá una
        </Link>
      </p>
    </section>
  );
}

export default Login;
