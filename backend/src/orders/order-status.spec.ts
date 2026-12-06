import { OrderStatus } from '../../generated/prisma/enums';
import { canTransition, previousStatuses } from './order-status';

const { PENDING, PAID, SHIPPED, DELIVERED, CANCELLED } = OrderStatus;

describe('order-status', () => {
  it.each([
    [PENDING, PAID],
    [PENDING, CANCELLED],
    [PAID, SHIPPED],
    [SHIPPED, DELIVERED],
  ])('permite %s → %s', (from, to) => {
    expect(canTransition(from, to)).toBe(true);
  });

  it.each([
    [PENDING, SHIPPED],
    [PENDING, DELIVERED],
    [PAID, CANCELLED],
    [PAID, PENDING],
    [SHIPPED, PAID],
    [DELIVERED, CANCELLED],
    [CANCELLED, PENDING],
    [CANCELLED, PAID],
    [PAID, PAID],
  ])('no permite %s → %s', (from, to) => {
    expect(canTransition(from, to)).toBe(false);
  });

  it('calcula desde qué estados se llega a cada uno', () => {
    expect(previousStatuses(CANCELLED)).toEqual([PENDING]);
    expect(previousStatuses(DELIVERED)).toEqual([SHIPPED]);
    expect(previousStatuses(PENDING)).toEqual([]);
  });
});
