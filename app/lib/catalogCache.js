// טוען את הקטלוג פעם אחת לזיכרון השרת ומגיש רק את השדות הדרושים.
import { fetchCatalog } from './catalogSource'

let cache = { at: 0, products: [] }

export async function cachedCatalog() {
  if (cache.products.length > 0 && Date.now() - cache.at < 600000) return cache.products
  const products = await fetchCatalog(600)
  if (products.length > 0) cache = { at: Date.now(), products }
  return products
}

export function slimProduct(product) {
  const copy = { ...product }
  delete copy.full_description
  delete copy.images
  return copy
}
