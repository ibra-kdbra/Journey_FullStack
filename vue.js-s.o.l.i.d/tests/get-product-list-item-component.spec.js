import { describe, expect, it } from 'vitest';
import getProductListItemComponent from '../src/utils/get-product-list-item-component';
import ElectronicsProductsListItem from '../src/components/electronics-products-list-item.vue';
import FashionProductsListItem from '../src/components/fashion-products-list-item.vue';
import GenericProductsListItem from '../src/components/generic-products-list-item.vue';

describe('getProductListItemComponent', () => {
  it('maps known types', () => {
    expect(getProductListItemComponent('electronics')).toBe(ElectronicsProductsListItem);
    expect(getProductListItemComponent('fashion')).toBe(FashionProductsListItem);
  });

  it.each(['toys', undefined, null, ''])('falls back to the generic card for %s', type => {
    expect(getProductListItemComponent(type)).toBe(GenericProductsListItem);
  });
});
