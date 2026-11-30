import mongoose from 'mongoose'
import Product from '../models/Product'
import Category from '../models/Category' // Ensure Category model is registered

const LISTING_SELECT = 'name slug shortDescription images variants.price'

class ProductRepository {
  async create(data) {
    return await Product.create(data)
  }

  async findById(id) {
    return await Product.findById(id).populate('category')
  }

  async findBySlug(slug) {
    return await Product.findOne({ slug, isActive: true }).populate('category')
  }

  async findAll(filters = {}, options = {}) {
    const query = { isActive: true, ...filters }
    let mongooseQuery = Product.find(query).sort({ createdAt: -1 })
    mongooseQuery = options.listing
      ? mongooseQuery.select(LISTING_SELECT).lean()
      : mongooseQuery.populate('category')

    if (options.limit) {
      mongooseQuery = mongooseQuery.limit(options.limit)
    }

    return await mongooseQuery
  }

  async search(searchTerm, filters = {}, options = {}) {
    const query = {
      isActive: true,
      $text: { $search: searchTerm },
      ...filters,
    }
    let mongooseQuery = Product.find(query).sort({ score: { $meta: 'textScore' } })
    mongooseQuery = options.listing
      ? mongooseQuery.select(LISTING_SELECT).lean()
      : mongooseQuery.populate('category')
    return await mongooseQuery
  }

  async countActiveByCategory(categoryIds) {
    const ids = categoryIds
      .map((id) => id?.toString?.() || '')
      .filter((id) => mongoose.Types.ObjectId.isValid(id))
      .map((id) => new mongoose.Types.ObjectId(id))

    if (ids.length === 0) return new Map()

    const rows = await Product.aggregate([
      { $match: { category: { $in: ids }, isActive: true } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ])

    return new Map(rows.map((row) => [row._id.toString(), row.count]))
  }

  async findByCategory(categoryId, filters = {}, options = {}) {
    const query = { category: categoryId, isActive: true, ...filters }
    let mongooseQuery = Product.find(query).sort({ createdAt: -1 })
    mongooseQuery = options.listing
      ? mongooseQuery.select(LISTING_SELECT).lean()
      : mongooseQuery.populate('category')
    return await mongooseQuery
  }

  async update(id, data) {
    return await Product.findByIdAndUpdate(id, data, { new: true, runValidators: true })
  }

  async delete(id) {
    return await Product.findByIdAndUpdate(id, { isActive: false }, { new: true })
  }

  async findVariantBySku(sku) {
    const product = await Product.findOne({ 'variants.sku': sku })
    if (!product) return null
    
    const variant = product.variants.find(v => v.sku === sku)
    return { product, variant }
  }

  async updateVariantInventory(sku, quantity) {
    return await Product.findOneAndUpdate(
      { 'variants.sku': sku },
      { $inc: { 'variants.$.inventory.quantity': quantity } },
      { new: true }
    )
  }

  async incrementViews(productId) {
    return await Product.findByIdAndUpdate(
      productId,
      { $inc: { 'analytics.views': 1 } },
      { new: true }
    )
  }

  async incrementConversions(productId) {
    return await Product.findByIdAndUpdate(
      productId,
      { $inc: { 'analytics.conversions': 1 } },
      { new: true }
    )
  }
}

export default new ProductRepository()

