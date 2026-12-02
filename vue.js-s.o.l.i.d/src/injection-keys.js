/**
 * @typedef {object} Product
 * @property {number} id
 * @property {string} name
 * @property {string} imageURL
 * @property {string} type
 */

/**
 * The contract the views depend on (DIP). Any object with these methods can
 * be provided, e.g. a LocalStorage service or a future remote one.
 *
 * @typedef {object} ProductsService
 * @property {(product: Product) => void} create
 * @property {() => Product[]} getAll
 * @property {() => void} deleteAll
 * @property {(searchQuery: string) => Product[]} search
 */

/** @type {symbol} Injection key for the {@link ProductsService}. */
export const productsServiceKey = Symbol('productsService');
