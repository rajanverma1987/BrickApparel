import * as stripeLib from '../../lib/payments/stripe'
import transactionRepository from '../repositories/TransactionRepository'
import orderRepository from '../repositories/OrderRepository'
import orderService from './OrderService'
import cartService from './CartService'
import emailService from './EmailService'

class PaymentService {
  async createStripeCheckoutSession({ order, customerEmail, cartSessionId, successUrl, cancelUrl }) {
    const session = await stripeLib.createCheckoutSession({
      order,
      successUrl,
      cancelUrl,
      customerEmail,
      cartSessionId,
    })

    const transaction = await transactionRepository.create({
      order: order._id,
      provider: 'stripe',
      transactionId: session.id,
      intentId: typeof session.payment_intent === 'string' ? session.payment_intent : undefined,
      amount: order.total,
      currency: 'USD',
      status: 'pending',
      metadata: {
        orderNumber: order.orderNumber,
        customerEmail,
        cartSessionId,
      },
    })

    await orderRepository.addTransaction(order._id, transaction._id)

    return {
      checkoutUrl: session.url,
      sessionId: session.id,
      transactionId: transaction._id,
    }
  }

  async confirmCheckoutSession(sessionId) {
    const session = await stripeLib.retrieveCheckoutSession(sessionId)
    if (!session?.metadata?.orderId) {
      throw new Error('Stripe session is missing the order')
    }
    return await this.applyCheckoutSession(session)
  }

  async handleStripeWebhook(event) {
    const sessionEvents = new Set([
      'checkout.session.completed',
      'checkout.session.async_payment_succeeded',
      'checkout.session.async_payment_failed',
      'checkout.session.expired',
    ])

    if (sessionEvents.has(event.type)) {
      const session = event.data.object
      const transaction = await this.findSessionTransaction(session)
      if (transaction && await this.eventAlreadyRecorded(transaction, event.id)) {
        return { success: true, duplicate: true }
      }
      if (transaction) {
        await transactionRepository.addWebhookEvent(transaction._id, {
          eventId: event.id,
          eventType: event.type,
          payload: session,
        })
      }

      if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
        return await this.applyCheckoutSession(session)
      }

      return await this.markCheckoutFailed(session)
    }

    if (event.type === 'charge.refunded') {
      const paymentIntentId = event.data.object.payment_intent
      const transaction = paymentIntentId
        ? await transactionRepository.findByIntentId(paymentIntentId)
        : null

      if (!transaction) {
        return { success: true, ignored: true }
      }
      if (await this.eventAlreadyRecorded(transaction, event.id)) {
        return { success: true, duplicate: true }
      }

      await transactionRepository.addWebhookEvent(transaction._id, {
        eventId: event.id,
        eventType: event.type,
        payload: event.data.object,
      })

      if (transaction.status !== 'refunded') {
        await transactionRepository.updateStatus(transaction._id, 'refunded')
        await orderService.markPaymentRefunded(transaction.order.toString())
      }

      return { success: true, transactionId: transaction._id }
    }

    return { success: true, ignored: true }
  }

  async applyCheckoutSession(session) {
    const transaction = await this.findSessionTransaction(session)
    if (!transaction) {
      throw new Error('Transaction not found')
    }

    const paid = session.payment_status === 'paid'
    if (!paid) {
      return { success: true, pending: true, orderId: session.metadata?.orderId }
    }

    const intentId = typeof session.payment_intent === 'string' ? session.payment_intent : undefined
    if (intentId && transaction.intentId !== intentId) {
      await transactionRepository.update(transaction._id, { intentId })
    }
    await transactionRepository.claimCapture(transaction._id, intentId)
    const markedOrder = await orderService.markPaymentCaptured(session.metadata.orderId)

    if (markedOrder) {
      await this.finalizePaidOrder(session)
    }

    return { success: true, orderId: session.metadata.orderId }
  }

  async markCheckoutFailed(session) {
    const transaction = await this.findSessionTransaction(session)
    if (!transaction || transaction.status === 'captured' || transaction.status === 'refunded') {
      return { success: true, ignored: true }
    }

    if (transaction.status !== 'failed') {
      await transactionRepository.updateStatus(transaction._id, 'failed')
    }
    if (session.metadata?.orderId) {
      await orderService.markPaymentFailed(session.metadata.orderId)
    }
    return { success: true }
  }

  async refundStripePayment(intentId, amount = null) {
    const transaction = await transactionRepository.findByIntentId(intentId)
    if (!transaction) {
      throw new Error('Transaction not found')
    }

    const refund = await stripeLib.createRefund(intentId, amount)
    await transactionRepository.updateStatus(transaction._id, 'refunded')
    await orderService.markPaymentRefunded(transaction.order.toString())
    return refund
  }

  async findSessionTransaction(session) {
    const bySession = await transactionRepository.findByTransactionId(session.id)
    if (bySession) return bySession

    if (session.metadata?.orderId) {
      const transactions = await transactionRepository.findByOrder(session.metadata.orderId)
      return transactions[0] || null
    }

    return null
  }

  async eventAlreadyRecorded(transaction, eventId) {
    return Boolean(transaction.webhookEvents?.some((event) => event.eventId === eventId))
  }

  async finalizePaidOrder(session) {
    const cartSessionId = session.metadata?.cartSessionId
    if (cartSessionId) {
      try {
        await cartService.clearCart(cartSessionId)
      } catch (error) {
        console.error('Failed to clear cart after payment:', error)
      }
    }

    const email = session.customer_details?.email || session.customer_email || session.metadata?.customerEmail
    if (!email || !session.metadata?.orderId) return

    try {
      const order = await orderRepository.findById(session.metadata.orderId)
      if (!order) return
      await emailService.sendOrderConfirmation(order, email)
      await emailService.sendOrderAlert(order)
    } catch (error) {
      console.error('Email sending failed:', error)
    }
  }
}

export default new PaymentService()
