import { maskPhone, maskPhoneGeneric } from './phone'

export interface Country {
  code: string
  name: string
  dial: string
  flag: string
}

// The first one is the default.
export const COUNTRIES: Country[] = [
  { code: 'BR', name: 'Brasil', dial: '55', flag: '🇧🇷' },
  { code: 'US', name: 'Estados Unidos', dial: '1', flag: '🇺🇸' },
  { code: 'PT', name: 'Portugal', dial: '351', flag: '🇵🇹' },
  { code: 'AR', name: 'Argentina', dial: '54', flag: '🇦🇷' },
  { code: 'MX', name: 'México', dial: '52', flag: '🇲🇽' },
  { code: 'ES', name: 'Espanha', dial: '34', flag: '🇪🇸' },
  { code: 'CO', name: 'Colômbia', dial: '57', flag: '🇨🇴' },
  { code: 'GB', name: 'Reino Unido', dial: '44', flag: '🇬🇧' },
]

const isBrazil = (country: Country): boolean => country.code === 'BR'

export function placeholderFor(country: Country): string {
  return isBrazil(country) ? '(11) 91234-5678' : 'Número'
}

// Groups the digits of a number without its country code.
export function formatNational(country: Country, digits: string): string {
  return (isBrazil(country) ? maskPhone : maskPhoneGeneric)(digits)
}

export function minDigits(country: Country): number {
  return isBrazil(country) ? 10 : 7
}
