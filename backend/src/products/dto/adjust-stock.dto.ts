import { IsInt, Max, Min, NotEquals } from 'class-validator';

export class AdjustStockDto {
  /**
   * Unidades a sumar (positivo, ej: llegó mercadería) o a restar (negativo,
   * ej: unidades dañadas). El stock nunca queda negativo.
   * @example 10
   */
  @NotEquals(0, { message: 'delta no puede ser 0' })
  @Min(-100_000)
  @Max(100_000)
  @IsInt()
  delta: number;
}
