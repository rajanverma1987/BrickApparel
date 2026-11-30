import Link from 'next/link'
import { getProductCatalog } from '../../../lib/storefront/catalog'
import ProductGrid from '../../../components/storefront/ProductGrid'

export async function generateMetadata({ searchParams }) {
  const resolvedSearchParams = await searchParams
  const category = resolvedSearchParams?.category
  const search = resolvedSearchParams?.search

  if (search) {
    return {
      title: `Search Results for "${search}" | Brick Apparel`,
      description: `Find ${search} at Brick Apparel. Shop the latest fashion trends and premium clothing.`,
      keywords: `${search}, clothing, fashion, apparel`,
    }
  }

  if (category) {
    return {
      title: `${category.charAt(0).toUpperCase() + category.slice(1)} | Brick Apparel`,
      description: `Shop ${category} at Brick Apparel. Premium quality clothing and fashion items.`,
      keywords: `${category}, clothing, fashion, apparel`,
    }
  }

  return {
    title: 'All Products | Brick Apparel',
    description: 'Browse our complete collection of premium clothing and fashion items. Find the perfect style for every occasion.',
    keywords: 'clothing, fashion, apparel, men, women, shoes, accessories',
  }
}

export default async function ProductsPage({ searchParams }) {
  const resolvedSearchParams = await searchParams
  const category = resolvedSearchParams?.category || ''
  const search = resolvedSearchParams?.search || ''
  const { products: productsWithRatings, categories: categoriesData } = await getProductCatalog(category, search)

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col md:flex-row gap-8">
        {/* Sidebar */}
        <aside className="md:w-64 flex-shrink-0">
          <div className="bg-white rounded-xl shadow-lg p-6 sticky top-20 border border-primary-100">
            <h3 className="font-bold text-lg mb-4 text-gray-800">Categories</h3>
            <ul className="space-y-2">
              <li>
                <Link
                  href="/products"
                  className="text-gray-700 hover:text-primary-600 hover:font-semibold transition-all block py-2 px-3 rounded-lg hover:bg-primary-50"
                >
                  All Products
                </Link>
              </li>
              {categoriesData.map((cat) => (
                <li key={cat._id.toString()}>
                  <a
                    href={`/products?category=${cat.slug}`}
                    className="text-gray-700 hover:text-primary-600 hover:font-semibold transition-all block py-2 px-3 rounded-lg hover:bg-primary-50"
                  >
                    {cat.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        {/* Products */}
        <div className="flex-1">
          <div className="mb-6">
            <h1 className="text-4xl font-bold mb-2 bg-gradient-to-r from-primary-600 to-accent-500 bg-clip-text text-transparent">
              Products
            </h1>
            {search && <p className="text-gray-600 text-lg">Search results for: &quot;{search}&quot;</p>}
          </div>
          <ProductGrid products={productsWithRatings} />
        </div>
      </div>
    </div>
  )
}

