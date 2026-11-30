import { redirect } from 'next/navigation'
import { headers, cookies } from 'next/headers'
import bcrypt from 'bcryptjs'
import { getAdminSession } from '../../../lib/auth/admin-auth'
import connectDB from '../../../lib/db/mongoose'
import adminUserRepository from '../../../domain/repositories/AdminUserRepository'
import { createToken } from '../../../lib/auth/session'
import { clearLoginFailures, isLoginAllowed, recordLoginFailure } from '../../../lib/security/login-rate-limit'
import LoginForm from '../../../components/admin/LoginForm'

const DUMMY_PASSWORD_HASH = bcrypt.hashSync('not-a-real-admin-password', 12)
const COOKIE_BASE = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
}

async function loginAction(formData) {
  'use server'

  const email = String(formData.get('email') || '').trim().toLowerCase()
  const password = String(formData.get('password') || '')
  const rememberMe = formData.get('rememberMe') === 'on'
  const headerStore = await headers()
  const ip = headerStore.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
  const rateKey = `${ip}:${email}`

  if (!isLoginAllowed(rateKey)) {
    return { success: false, error: 'Too many login attempts. Try again in 15 minutes.' }
  }

  try {
    await connectDB()

    const admin = email ? await adminUserRepository.findByEmail(email) : null
    const passwordHash = admin?.password || DUMMY_PASSWORD_HASH
    const passwordMatches = await bcrypt.compare(password, passwordHash)
    const isValid = Boolean(admin?.isActive && passwordMatches)

    if (!isValid) {
      recordLoginFailure(rateKey)
      return { success: false, error: 'Invalid credentials' }
    }

    clearLoginFailures(rateKey)

    const maxAge = rememberMe ? 30 * 24 * 60 * 60 : 12 * 60 * 60
    const token = createToken({ adminId: admin._id.toString() }, rememberMe ? '30d' : '12h')
    const cookieStore = await cookies()

    cookieStore.set('adminToken', token, {
      ...COOKIE_BASE,
      maxAge,
    })

    if (rememberMe) {
      cookieStore.set('adminRememberedEmail', email, {
        ...COOKIE_BASE,
        maxAge: 30 * 24 * 60 * 60,
      })
      cookieStore.set('adminRememberMe', 'true', {
        ...COOKIE_BASE,
        maxAge: 30 * 24 * 60 * 60,
      })
    } else {
      cookieStore.delete('adminRememberedEmail')
      cookieStore.delete('adminRememberMe')
    }

    return { success: true }
  } catch (error) {
    console.error('Admin login failed:', error)
    return { success: false, error: 'Unable to sign in. Try again.' }
  }
}

export default async function AdminLoginPage() {
  const admin = await getAdminSession()

  if (admin) {
    redirect('/admin')
  }

  // Get remembered email from cookie
  const cookieStore = await cookies()
  const rememberedEmail = cookieStore.get('adminRememberedEmail')?.value || ''
  const rememberMeChecked = cookieStore.get('adminRememberMe')?.value === 'true'

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 via-white to-primary-50">
      <div className="w-full max-w-md">
        {/* Logo/Brand Section */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-primary-600 rounded-2xl shadow-lg mb-4">
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Admin Panel</h1>
          <p className="text-gray-600">Sign in to access your dashboard</p>
        </div>

        {/* Login Card */}
        <div className="bg-white rounded-2xl shadow-xl p-8 border border-gray-100">
          <LoginForm action={loginAction} rememberedEmail={rememberedEmail} rememberMeChecked={rememberMeChecked} />
        </div>

        {/* Footer */}
        <p className="text-center text-sm text-gray-500 mt-6">
          Secure admin access
        </p>
      </div>
    </div>
  )
}

