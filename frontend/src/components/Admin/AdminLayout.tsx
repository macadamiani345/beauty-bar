import { NavLink, Outlet } from 'react-router';
import './Admin.css';

/** Marco del panel: título y pestañas entre productos y pedidos. */
function AdminLayout() {
  return (
    <section className="admin">
      <h1 className="tituloPagina">Panel de administración</h1>
      <nav className="admin-tabs" aria-label="Secciones del panel">
        <NavLink to="/admin/productos">Productos</NavLink>
        <NavLink to="/admin/pedidos">Pedidos</NavLink>
      </nav>
      <Outlet />
    </section>
  );
}

export default AdminLayout;
