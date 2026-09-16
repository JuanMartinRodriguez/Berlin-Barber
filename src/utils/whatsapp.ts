export function toArgentinaWhatsAppNumber(value: string): string {
  let digits = value.replace(/\D/g, '').replace(/^00/, '')

  if (digits.startsWith('549')) return digits
  if (digits.startsWith('54')) digits = digits.slice(2)
  digits = digits.replace(/^0/, '')

  return `549${digits}`
}
