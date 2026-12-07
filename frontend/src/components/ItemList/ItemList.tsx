import type { Product } from '../../api/products.ts';
import Item from '../Item/Item.tsx';
import './ItemList.css';

interface ItemListProps {
  products: Product[];
}

function ItemList({ products }: ItemListProps) {
  return (
    <div className="contenedorProductos">
      {products.map((product) => (
        <Item key={product.id} product={product} />
      ))}
    </div>
  );
}

export default ItemList;
