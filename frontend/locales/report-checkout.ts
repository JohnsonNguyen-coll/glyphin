export const reportCheckout = {
  approve: 'Approve the exact USDC amount for Permit2',
  approvalHelp: 'If your USDC allowance is insufficient, Glyphin asks for an approval transaction first. After it confirms, choose Unlock report again to review and sign the payment.',
  anchorTransaction: 'Evidence anchor transaction (optional if recent)',
  expired: 'Access to this report has expired. You can unlock it again.',
} as const
