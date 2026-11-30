'use server'

import { cookies } from 'next/headers'
import connectDB from '../lib/db/mongoose'
import cartService from '../domain/services/CartService'
import orderService from '../domain/services/OrderService'
import paymentService from '../domain/services/PaymentService'
import { assertStripeConfigured } from '../lib/payments/stripe'

function resolveAppBaseUrl() {
  const configured = process.env.APP_URL?.trim()
  const local = process.env.NEXTAUTH_URL?.trim() || 'http://localhost:3005'
  const raw = configured || local
  if (raw.startsWith('http://') || raw.startsWith('https://')) {
    return raw.replace(/\/$/, '')
  }
  if (process.env.NODE_ENV === 'production') {
    return `https://${raw.replace(/\/$/, '')}`
  }
  return local.replace(/\/$/, '')
}

export async function createOrderAction(formData) {
  try {
    await connectDB()

    const cookieStore = await cookies()
    const sessionId = cookieStore.get('sessionId')?.value

    if (!sessionId) {
      return { success: false, error: 'Session not found' }
    }

    const cart = await cartService.getCart(sessionId)
    if (!cart || !cart.items || cart.items.length === 0) {
      return { success: false, error: 'Cart is empty' }
    }

    const shippingAddress = {
      firstName: formData.get('shippingFirstName'),
      lastName: formData.get('shippingLastName'),
      addressLine1: formData.get('shippingAddress1'),
      addressLine2: formData.get('shippingAddress2'),
      city: formData.get('shippingCity'),
      state: formData.get('shippingState'),
      zipCode: formData.get('shippingZip'),
      country: formData.get('shippingCountry') || 'US',
      phone: formData.get('shippingPhone'),
    }

    const billingAddress = {
      firstName: formData.get('billingFirstName') || shippingAddress.firstName,
      lastName: formData.get('billingLastName') || shippingAddress.lastName,
      addressLine1: formData.get('billingAddress1') || shippingAddress.addressLine1,
      addressLine2: formData.get('billingAddress2') || shippingAddress.addressLine2,
      city: formData.get('billingCity') || shippingAddress.city,
      state: formData.get('billingState') || shippingAddress.state,
      zipCode: formData.get('billingZip') || shippingAddress.zipCode,
      country: formData.get('billingCountry') || shippingAddress.country,
      phone: formData.get('billingPhone') || shippingAddress.phone,
    }

    const guestEmail = formData.get('email')
    assertStripeConfigured()

    const order = await orderService.createOrder(
      cart,
      shippingAddress,
      billingAddress,
      null,
      guestEmail
    )

    const baseUrl = resolveAppBaseUrl()

    try {
      const paymentResult = await paymentService.createStripeCheckoutSession({
        order,
        customerEmail: guestEmail,
        cartSessionId: sessionId,
        successUrl: `${baseUrl}/order-success/${order._id}?session_id={CHECKOUT_SESSION_ID}`,
        cancelUrl: `${baseUrl}/checkout?cancelled=1`,
      })

      return {
        success: true,
        orderId: order._id.toString(),
        orderNumber: order.orderNumber,
        checkoutUrl: paymentResult.checkoutUrl,
      }
    } catch (paymentError) {
      await orderService.markPaymentFailed(order._id.toString())
      return { success: false, error: paymentError.message }
    }
  } catch (error) {
    return { success: false, error: error.message }
  }
}
