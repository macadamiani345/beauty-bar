import { NavLink } from 'react-router';
import { useCategories } from '../../hooks/useCategories.ts';
import './CategoryNav.css';

function CategoryNav() {
  const { data: categories, isPending, isError } = useCategories();

  if (isPending) {
    return <p className="category-nav__status">Cargando categorías…</p>;
  }

  if (isError) {
    return (
      <p className="category-nav__status">
        No se pudieron cargar las categorías.
      </p>
    );
  }

  return (
    <nav className="category-nav" aria-label="Categorías">
      <ul className="category-nav__list">
        {categories.map((category) => (
          <li key={category.id}>
            <NavLink
              to={`/categoria/${category.slug}`}
              className="category-nav__link"
            >
              {category.name}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default CategoryNav;
