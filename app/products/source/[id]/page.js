import { notFound } from 'next/navigation'
import ProductPageClient from '../../[id]/ProductPageClient'
import { findSourceProduct } from '../../../lib/productIdentity.mjs'
import { fetchCatalog } from '../../../lib/catalogSource'

export default async function SourceProductPage({ params }) {
  const products = await fetchCatalog(600)
  if (!products.length) throw new Error('Catalog unavailable')
  const product = findSourceProduct(products, params.id)
  if (!product) notFound()
  return <ProductPageClient product={product} />
}
