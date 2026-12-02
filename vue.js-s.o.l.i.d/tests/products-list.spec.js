import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import ProductsList from '../src/components/products-list.vue';

describe('ProductsList', () => {
  it('renders every product, including unknown types, without throwing', () => {
    const products = [
      { id: 1, name: 'Phone', imageURL: 'a.png', type: 'electronics' },
      { id: 2, name: 'Mystery', imageURL: 'b.png', type: 'unknown' }
    ];
    const wrapper = mount(ProductsList, { props: { products } });
    expect(wrapper.findAll('li')).toHaveLength(2);
    expect(wrapper.find('img[alt="Mystery"]').exists()).toBe(true);
  });
});
