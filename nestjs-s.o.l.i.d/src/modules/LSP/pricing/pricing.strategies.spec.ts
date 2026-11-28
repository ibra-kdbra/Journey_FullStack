import { RegularPricingStrategy } from './regular-pricing-strategy.service';
import { SalePricingStrategy } from './sale-pricing-strategy.service';
import { PricingService } from './pricing.service';

// LSP: every strategy must be usable wherever a PricingService is expected.
describe.each([
  ['RegularPricingStrategy', new RegularPricingStrategy(), 100, 100],
  ['SalePricingStrategy', new SalePricingStrategy(), 100, 80],
])('%s', (_name, strategy: PricingService, base, expected) => {
  it(`prices ${base} as ${expected}`, () => {
    expect(strategy.calculatePrice(base)).toBe(expected);
  });

  it('prices 0 as 0', () => {
    expect(strategy.calculatePrice(0)).toBe(0);
  });
});

describe('SalePricingStrategy', () => {
  it('applies a 20% discount', () => {
    expect(new SalePricingStrategy().calculatePrice(50)).toBeCloseTo(40);
  });
});
