import { unstable_cache } from 'next/cache'
import connectDB from '../db/mongoose'
import contentBlockRepository from '../../domain/repositories/ContentBlockRepository'
import productRepository from '../../domain/repositories/ProductRepository'
import categoryRepository from '../../domain/repositories/CategoryRepository'
import reviewService from '../../domain/services/ReviewService'

function serialize(doc) {
  const plain = doc?.toObject ? doc.toObject() : doc
  return JSON.parse(JSON.stringify(plain))
}

async function loadHomeCatalog() {
  await connectDB()
  const [contentBlocks, featuredProducts] = await Promise.all([
    contentBlockRepository.findAll(),
    productRepository.findAll({}, { limit: 8, listing: true }),
  ])

  const products = await reviewService.attachRatingStats(featuredProducts.map(serialize))
  const blocks = contentBlocks.map(serialize)
  return { products, blocks }
}

async function loadProductCatalog(categorySlug, searchTerm) {
  await connectDB()

  let products = []
  if (searchTerm) {
    products = await productRepository.search(searchTerm, {}, { listing: true })
  } else if (categorySlug) {
    const categoryDoc = await categoryRepository.findBySlug(categorySlug)
    if (categoryDoc) {
      products = await productRepository.findByCategory(categoryDoc._id, {}, { listing: true })
    }
  } else {
    products = await productRepository.findAll({}, { listing: true })
  }

  const categories = await categoryRepository.findAll()
  const productsWithRatings = await reviewService.attachRatingStats(products.map(serialize))

  return {
    products: productsWithRatings,
    categories: categories.map(serialize),
  }
}

export const getHomeCatalog = unstable_cache(loadHomeCatalog, ['storefront-home-catalog'], {
  revalidate: 60,
})

export const getProductCatalog = unstable_cache(loadProductCatalog, ['storefront-product-catalog'], {
  revalidate: 60,
})
