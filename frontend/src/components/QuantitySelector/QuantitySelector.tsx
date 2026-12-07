import './QuantitySelector.css';

interface QuantitySelectorProps {
  value: number;
  min?: number;
  max: number;
  onIncrease: () => void;
  onDecrease: () => void;
  /** Nombre del producto, para que los botones se entiendan con lector de pantalla. */
  label: string;
}

function QuantitySelector({
  value,
  min = 1,
  max,
  onIncrease,
  onDecrease,
  label,
}: QuantitySelectorProps) {
  return (
    <div className="quantity-selector" role="group" aria-label={`Cantidad de ${label}`}>
      <button
        type="button"
        className="quantity-selector__button"
        onClick={onDecrease}
        disabled={value <= min}
        aria-label="Disminuir cantidad"
      >
        −
      </button>
      <span className="quantity-selector__value" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        className="quantity-selector__button"
        onClick={onIncrease}
        disabled={value >= max}
        aria-label="Aumentar cantidad"
      >
        +
      </button>
    </div>
  );
}

export default QuantitySelector;
