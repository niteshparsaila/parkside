export const scenarios = {
  success: ['Success', 'Payment confirmed after 2 seconds'],
  delayed: ['Delayed', 'Confirmation arrives after 12 seconds'],
  duplicate: ['Duplicate', 'The same success event arrives twice'],
  retry: ['Retry delivery', 'Two temporary errors, then success'],
  declined: ['Declined', 'The provider declines the test payment'],
  outage: ['Webhook outage', 'All four delivery attempts fail'],
}
export const paymentLabel = {
  pending: 'Payment pending',
  paid: 'Paid',
  failed: 'Failed',
  void: 'Voided',
  refunding: 'Refund pending',
  refund_failed: 'Refund failed',
  refunded: 'Refunded',
}
