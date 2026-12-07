import { useId, type FormEvent } from 'react';
import Swal from 'sweetalert2';
import './Form.css';

function Form() {
  const id = useId();

  // Todavía no hay backend para la suscripción: se evita que el formulario
  // recargue la página y se avisa.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void Swal.fire({
      toast: true,
      position: 'top-end',
      icon: 'info',
      title: 'La suscripción estará disponible muy pronto',
      showConfirmButton: false,
      timer: 2000,
    });
    event.currentTarget.reset();
  }

  return (
    <form className="formSuscripcion" onSubmit={handleSubmit}>
      <input
        type="email"
        id={id}
        required
        placeholder="Ingrese su email..."
        aria-label="Suscribirse al boletín"
      />
      <button type="submit">OK</button>
    </form>
  );
}

export default Form;
