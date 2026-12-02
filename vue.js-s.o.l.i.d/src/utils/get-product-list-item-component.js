import ElectronicsProductsListItem from '../components/electronics-products-list-item.vue';
import FashionProductsListItem from '../components/fashion-products-list-item.vue';
import GenericProductsListItem from '../components/generic-products-list-item.vue';

// Unknown types fall back to a generic card instead of crashing the whole list.
export default function getProductListItemComponent(productType) {
  switch(productType) {
    case 'electronics':
      return ElectronicsProductsListItem;
    case 'fashion':
      return FashionProductsListItem;
    default:
      return GenericProductsListItem;
  }
}
