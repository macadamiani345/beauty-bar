import { Navigate, Route, Routes } from 'react-router';
import Header from './components/Header/Header.tsx';
import Footer from './components/Footer/Footer.tsx';
import Carrusel from './components/Carrusel/Carrusel.tsx';
import Extras from './components/Extras/Extras.tsx';
import ItemListContainer from './components/ItemListContainer/ItemListContainer.tsx';
import ItemDetailContainer from './components/ItemDetailContainer/ItemDetailContainer.tsx';
import Conoce from './components/Conoce/Conoce.tsx';
import Tienda from './components/Tienda/Tienda.tsx';
import Tutoriales from './components/Tutoriales/Tutoriales.tsx';
import Carrito from './components/Carrito/Carrito.tsx';
import Checkout from './components/Checkout/Checkout.tsx';
import NoEncontrado from './components/NoEncontrado/NoEncontrado.tsx';
import PagoResultado from './components/PagoResultado/PagoResultado.tsx';
import Login from './components/Login/Login.tsx';
import Registro from './components/Registro/Registro.tsx';
import Perfil from './components/Perfil/Perfil.tsx';
import RequireAuth from './components/RequireAuth/RequireAuth.tsx';
import RequireAdmin from './components/RequireAdmin/RequireAdmin.tsx';
import AdminLayout from './components/Admin/AdminLayout.tsx';
import AdminProductos from './components/Admin/AdminProductos.tsx';
import AdminPedidos from './components/Admin/AdminPedidos.tsx';

function App() {
  return (
    <>
      {/* Primer elemento al usar Tab: evita recorrer todo el header. */}
      <a href="#contenido" className="saltar-contenido">
        Saltar al contenido
      </a>
      <Header />

      <main id="contenido" tabIndex={-1}>
        <Routes>
          <Route
            path="/"
            element={
              <>
                <h1 className="visually-hidden">
                  Beauty Bar: tienda online de maquillaje
                </h1>
                <Carrusel />
                <ItemListContainer greeting="Productos Nuevos" limit={5} />
                <Extras />
              </>
            }
          />

          <Route
            path="/productos"
            element={<ItemListContainer catalogo showCategoryFilter />}
          />
          <Route
            path="/categoria/:categoryId"
            element={<ItemListContainer catalogo showCategoryFilter />}
          />
          <Route path="/detalle/:itemId" element={<ItemDetailContainer />} />
          <Route path="/conoce" element={<Conoce />} />
          <Route path="/tienda" element={<Tienda />} />
          <Route path="/tutoriales" element={<Tutoriales />} />

          <Route
            path="/carrito"
            element={
              <>
                <Carrito />
                <ItemListContainer greeting="Productos Nuevos" limit={5} />
              </>
            }
          />

          <Route path="/checkout" element={<Checkout />} />
          <Route path="/checkout/resultado" element={<PagoResultado />} />
          <Route path="/ingresar" element={<Login />} />
          <Route path="/registro" element={<Registro />} />
          <Route
            path="/perfil"
            element={
              <RequireAuth>
                <Perfil />
              </RequireAuth>
            }
          />

          <Route
            path="/admin"
            element={
              <RequireAdmin>
                <AdminLayout />
              </RequireAdmin>
            }
          >
            <Route index element={<Navigate to="productos" replace />} />
            <Route path="productos" element={<AdminProductos />} />
            <Route path="pedidos" element={<AdminPedidos />} />
          </Route>

          <Route path="*" element={<NoEncontrado />} />
        </Routes>
      </main>

      <Footer />
    </>
  );
}

export default App;
