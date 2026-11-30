import Stripe from 'stripe'

let stripeClient

export function assertStripeConfigured() {
  getStripe()
}

function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY
  if (!key || key.includes('your_stripe_secret_key')) {
    throw new Error('Stripe is not configured. Add STRIPE_SECRET_KEY before accepting payments.')
  }
  if (!stripeClient) {
    stripeClient = new Stripe(key)
  }
  return stripeClient
}

function toCents(amount) {
  return Math.round(Number(amount) * 100)
}

function buildLineItems(order) {
  const lineItems = order.items.map((item) => {
    const description = [item.variant?.size, item.variant?.color].filter(Boolean).join(' / ')
    return {
      quantity: item.quantity,
      price_data: {
        currency: 'usd',
        unit_amount: toCents(item.price),
        product_data: {
          name: item.productName || 'Product',
          ...(description ? { description } : {}),
        },
      },
    }
  })

  const productCents = lineItems.reduce(
    (sum, item) => sum + item.price_data.unit_amount * item.quantity,
    0
  )
  const shippingCents = toCents(order.shippingCost || 0)
  const taxCents = toCents(order.total) - productCents - shippingCents

  if (taxCents < 0) {
    throw new Error('Order total does not match its line items')
  }

  if (shippingCents > 0) {
    lineItems.push({
      quantity: 1,
      price_data: {
        currency: 'usd',
        unit_amount: shippingCents,
        product_data: { name: 'Shipping' },
      },
    })
  }

  if (taxCents > 0) {
    lineItems.push({
      quantity: 1,
      price_data: {
        currency: 'usd',
        unit_amount: taxCents,
        product_data: { name: 'Tax' },
      },
    })
  }

  return lineItems
}

export async function createCheckoutSession({
  order,
  successUrl,
  cancelUrl,
  customerEmail,
  cartSessionId,
}) {
  try {
    return await getStripe().checkout.sessions.create({
      mode: 'payment',
      customer_email: customerEmail,
      client_reference_id: order._id.toString(),
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata: {
        orderId: order._id.toString(),
        orderNumber: order.orderNumber,
        cartSessionId: cartSessionId || '',
        customerEmail: customerEmail || '',
      },
      line_items: buildLineItems(order),
    })
  } catch (error) {
    throw new Error(error.message?.startsWith('Stripe is not configured')
      ? error.message
      : `Stripe error: ${error.message}`)
  }
}

export async function retrieveCheckoutSession(sessionId) {
  try {
    return await getStripe().checkout.sessions.retrieve(sessionId)
  } catch (error) {
    throw new Error(`Stripe error: ${error.message}`)
  }
}

export async function createRefund(intentId, amount = null) {
  try {
    const refundData = { payment_intent: intentId }
    if (amount) {
      refundData.amount = toCents(amount)
    }
    return await getStripe().refunds.create(refundData)
  } catch (error) {
    throw new Error(`Stripe error: ${error.message}`)
  }
}

export function constructWebhookEvent(payload, signature, secret) {
  if (!secret || secret.includes('your_webhook_secret')) {
    throw new Error('Stripe webhook secret is not configured')
  }
  return getStripe().webhooks.constructEvent(payload, signature, secret)
}
