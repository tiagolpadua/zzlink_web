import { describe, it, expect } from 'vitest'
import { COUNTRIES, formatNational, minDigits, placeholderFor } from './countries'

const country = (code: string): (typeof COUNTRIES)[number] => {
  const found = COUNTRIES.find((c) => c.code === code)
  if (!found) throw new Error(`No country ${code}`)
  return found
}

describe('countries', () => {
  it('starts with Brazil, the default country', () => {
    expect(COUNTRIES[0].code).toBe('BR')
  })

  it('shows an example only for Brazil', () => {
    expect(placeholderFor(country('BR'))).toBe('(11) 91234-5678')
    expect(placeholderFor(country('PT'))).toBe('Número')
  })

  it('groups the digits as each country does', () => {
    expect(formatNational(country('BR'), '11912345678')).toBe('(11) 91234-5678')
    expect(formatNational(country('PT'), '912345678')).toBe('912 345 678')
  })

  it('asks for more digits in Brazil', () => {
    expect(minDigits(country('BR'))).toBe(10)
    expect(minDigits(country('US'))).toBe(7)
  })
})
