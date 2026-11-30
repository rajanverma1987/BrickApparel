import { randomBytes } from 'crypto'
import jwt from 'jsonwebtoken'
import adminUserRepository from '../../domain/repositories/AdminUserRepository'
import customerRepository from '../../domain/repositories/CustomerRepository'

function getJwtSecret() {
  const secret = process.env.NEXTAUTH_SECRET
  const isPlaceholder = !secret || secret === 'your-secret-key-change-in-production' || secret.length < 32

  if (process.env.NODE_ENV === 'production' && isPlaceholder) {
    throw new Error('NEXTAUTH_SECRET must be a random string of at least 32 characters')
  }

  return secret || 'dev-only-secret-change-me'
}

export function createToken(payload, expiresIn = '12h') {
  return jwt.sign(payload, getJwtSecret(), { expiresIn })
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, getJwtSecret())
  } catch {
    return null
  }
}

export async function getAdminUser(token) {
  try {
    const decoded = verifyToken(token)
    if (!decoded || !decoded.adminId) return null

    const admin = await adminUserRepository.findById(decoded.adminId)
    if (!admin || !admin.isActive) return null

    return admin
  } catch (error) {
    return null
  }
}

export async function getCustomer(token) {
  try {
    const decoded = verifyToken(token)
    if (!decoded || !decoded.customerId) return null

    const customer = await customerRepository.findById(decoded.customerId)
    if (!customer || !customer.isActive) return null

    return customer
  } catch (error) {
    return null
  }
}

export function generateSessionId() {
  return `sess_${randomBytes(24).toString('hex')}`
}

