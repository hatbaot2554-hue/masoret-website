import { notFound } from 'next/navigation'
import ProductPageClient from '../../[id]/ProductPageClient'
import { fetchProduct } from '../../../lib/catalogSource'

export default async function SourceProductPage({ params }) {
  const product = await fetchProduct(params.id, 600)
  if (!product) notFound()
  return <ProductPageClient product={product} />
}
