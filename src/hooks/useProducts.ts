import {useStore} from '../context/StoreContext';

export function useProducts() {
  const {products, categories, categoryTabs, combos, activeCombos, refreshCatalog} =
    useStore();
  return {
    products,
    categories,
    categoryTabs,
    combos,
    activeCombos,
    refreshCatalog,
  };
}
