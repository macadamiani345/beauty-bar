import { useState, type FormEvent } from 'react';
import './SearchBar.css';

interface SearchBarProps {
  initialValue: string;
  onSearch: (term: string) => void;
}

/**
 * Busca al enviar el formulario. Quien lo usa le pasa una `key` con el
 * término actual, así el campo se reinicia si la búsqueda cambia desde afuera
 * (por ejemplo, con el botón "atrás").
 */
function SearchBar({ initialValue, onSearch }: SearchBarProps) {
  const [term, setTerm] = useState(initialValue);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch(term.trim());
  }

  return (
    <form className="search-bar" role="search" onSubmit={handleSubmit}>
      <label htmlFor="product-search" className="search-bar__label">
        Buscar productos
      </label>
      <input
        id="product-search"
        type="search"
        className="search-bar__input"
        placeholder="Buscar por nombre…"
        value={term}
        maxLength={100}
        onChange={(event) => setTerm(event.target.value)}
      />
      <button type="submit" className="search-bar__button">
        Buscar
      </button>
    </form>
  );
}

export default SearchBar;
