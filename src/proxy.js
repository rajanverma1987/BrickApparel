import { NextResponse } from 'next/server'

export function proxy(request) {
  const { pathname } = request.nextUrl
  const isAdminLogin = pathname === '/admin/login' || pathname.startsWith('/admin/login/')

  if (pathname.startsWith('/admin') && !isAdminLogin) {
    const token = request.cookies.get('adminToken')?.value
    if (!token) {
      const loginUrl = request.nextUrl.clone()
      loginUrl.pathname = '/admin/login'
      loginUrl.search = ''
      return NextResponse.redirect(loginUrl)
    }
  }

  const response = NextResponse.next()
  if (pathname.startsWith('/admin')) {
    response.headers.set('Cache-Control', 'private, no-store')
  }
  return response
}

export const config = {
  matcher: ['/admin/:path*'],
}
