import type { Barber } from './types'

interface BusinessConfig {
  name: string
  eyebrow: string
  logoPath: string
  whatsappNumber?: string
  barbers: Barber[]
}

export const businessConfig: BusinessConfig = {
  name: 'Berlin Barber',
  eyebrow: 'Reserva online',
  logoPath: '/logoBerlinBarber.png',
  whatsappNumber: undefined,
  barbers: [
    { id: 'pedro', name: 'Pedro Ali', initials: 'PA' },
    { id: 'gonzalo', name: 'Gonzalo Antonietti', initials: 'GA' },
  ],
}
