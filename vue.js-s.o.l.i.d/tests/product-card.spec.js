import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import ProductCard from '../src/components/product-card.vue';

describe('ProductCard', () => {
  it('declares and emits addToCart, and the image has alt text', async () => {
    const product = { id: 1, name: 'Phone', imageURL: 'a.png' };
    const wrapper = mount(ProductCard, { props: { product } });
    expect(ProductCard.emits).toEqual(['addToCart']);
    expect(wrapper.find('img').attributes('alt')).toBe('Phone');
    await wrapper.find('button').trigger('click');
    expect(wrapper.emitted('addToCart')[0]).toEqual([product]);
  });
});
