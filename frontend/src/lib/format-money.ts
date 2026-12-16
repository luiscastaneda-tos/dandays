export function formatMoney(amountCents: number, currency: string = 'mxn'): string {
  const amount = amountCents / 100
  const hasDecimals = amountCents % 100 !== 0
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: currency.toUpperCase(),
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  }).format(amount)
}
