import './style.css'
import Alpine from '@alpinejs/csp'
import focus from '@alpinejs/focus'
import {
  sanitize,
  isInternational,
  parsePhoneInput,
  toWaUrl,
  maskPhone,
  maskPhoneGeneric,
} from './phone'
import { renderQr, clearQr, downloadQr } from './qr'
import { createToastController, type ToastType } from './toast'

// ── Types ─────────────────────────────────────────────────────────────────────

interface Country {
  code: string
  name: string
  dial: string
  flag: string
}

interface HistoryItem {
  id: string
  link: string
  display: string
  ts: number
}

interface ZZLinkResult {
  link: string
  display: string
}

interface ZZLinkState {
  version: string
  countries: Country[]
  countryIdx: number
  countryOpen: boolean
  rawPhone: string
  // Text whose country code is incomplete or refused; empty when rawPhone is usable.
  pendingText: string
  message: string
  showMessage: boolean
  result: ZZLinkResult | null
  error: string
  copied: boolean
  showQr: boolean
  qrReady: boolean
  qrError: boolean
  toast: string
  toastType: ToastType
  history: HistoryItem[]
  init(): void
  selectedCountry(): Country
  phonePlaceholder(): string
  formattedPhone(): string
  onPhoneInput(event: Event): void
  readPhone(text: string): void
  resolvePending(): void
  toggleCountry(): void
  selectCountry(idx: number): void
  closeCountries(shouldRefocus: boolean): void
  onCountryKey(event: KeyboardEvent): void
  toggleMessage(): void
  generate(): void
  clearInput(): void
  copyLink(text: string, shouldMarkCopied?: boolean): Promise<void>
  openWhatsApp(): void
  shareLink(): Promise<void>
  openQr(): void
  closeQr(): void
  downloadQrCode(): void
  clearHistory(): void
  deleteHistoryItem(id: string): void
  relativeTime(ts: number): string
}

interface ZZLinkData extends ZZLinkState {
  $watch(prop: string, callback: (value: unknown) => void): void
  $nextTick(callback: () => void): Promise<void>
}

// ── Constants ─────────────────────────────────────────────────────────────────

const COUNTRIES: Country[] = [
  { code: 'BR', name: 'Brasil', dial: '55', flag: '🇧🇷' },
  { code: 'US', name: 'Estados Unidos', dial: '1', flag: '🇺🇸' },
  { code: 'PT', name: 'Portugal', dial: '351', flag: '🇵🇹' },
  { code: 'AR', name: 'Argentina', dial: '54', flag: '🇦🇷' },
  { code: 'MX', name: 'México', dial: '52', flag: '🇲🇽' },
  { code: 'ES', name: 'Espanha', dial: '34', flag: '🇪🇸' },
  { code: 'CO', name: 'Colômbia', dial: '57', flag: '🇨🇴' },
  { code: 'GB', name: 'Reino Unido', dial: '44', flag: '🇬🇧' },
]

const HISTORY_KEY = 'zzlink_history'
const HISTORY_MAX = 20
const COPY_FEEDBACK_MS = 1600

const INCOMPLETE_ERROR = 'Número incompleto. Confira o DDD e o número.'
const PENDING_ERRORS = {
  incomplete: '',
  unknown: 'Código de país não disponível.',
  tooLong: 'Número longo demais. Confira o número.',
  invalid: 'Número inválido. Confira o número.',
}

const countryOptions = (): HTMLElement[] => [
  ...document.querySelectorAll<HTMLElement>('.zz-dropdown-item'),
]

// The button that had the focus is gone: move on to the item that took its place, or to the
// title when the list is empty, so that the keyboard does not go back to the top of the page
function focusHistory(index: number): void {
  const buttons = document.querySelectorAll<HTMLElement>('.zz-history-item .zz-icon-btn--danger')
  const target = buttons[index] ?? document.querySelector<HTMLElement>('#history-title')
  target.focus()
}

// ── Component ─────────────────────────────────────────────────────────────────

Alpine.data('zzlink', (): ZZLinkState => {
  let toastCtrl: ReturnType<typeof createToastController> | null = null
  let qrRequest = 0

  return {
    version: __APP_VERSION__,
    countries: COUNTRIES,
    countryIdx: 0,
    countryOpen: false,
    rawPhone: '',
    pendingText: '',
    message: '',
    showMessage: false,
    result: null,
    error: '',
    copied: false,
    showQr: false,
    qrReady: false,
    qrError: false,
    toast: '',
    toastType: 'success',
    history: [],

    init(this: ZZLinkData): void {
      try {
        const stored = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]') as unknown
        if (Array.isArray(stored)) this.history = stored as HistoryItem[]
      } catch {
        // corrupted storage — start fresh
      }

      toastCtrl = createToastController(
        ({ message, type }) => {
          this.toast = message
          this.toastType = type
        },
        () => {
          this.toast = ''
        },
      )

      // The generated link no longer matches what is on the screen
      this.$watch('message', () => {
        this.result = null
      })

      const drawQr = async (isCurrent: () => boolean): Promise<void> => {
        try {
          await renderQr('qr-container', this.result?.link ?? '', isCurrent)
          if (isCurrent()) this.qrReady = true
        } catch {
          if (isCurrent()) this.qrError = true
        }
      }

      this.$watch('showQr', (isActive) => {
        // Each opening or closing invalidates a QR code that is still loading
        const request = ++qrRequest
        const isCurrent = (): boolean => request === qrRequest
        this.qrReady = false
        this.qrError = false

        if (!isActive) {
          clearQr('qr-container')
          return
        }

        void drawQr(isCurrent)
      })

      document.addEventListener('keydown', (e: KeyboardEvent) => {
        if (e.key !== 'Escape') {
          return
        }

        this.closeCountries(true)
        this.showQr = false
      })
    },

    selectedCountry(this: ZZLinkData): Country {
      return this.countries[this.countryIdx]
    },

    phonePlaceholder(this: ZZLinkData): string {
      return this.selectedCountry().code === 'BR' ? '(11) 91234-5678' : 'Número'
    },

    formattedPhone(this: ZZLinkData): string {
      if (this.pendingText) return this.pendingText
      const country = this.selectedCountry()
      const digits = sanitize(this.rawPhone)
      return (country.code === 'BR' ? maskPhone : maskPhoneGeneric)(digits)
    },

    onPhoneInput(this: ZZLinkData, event: Event): void {
      const input = event.target as HTMLInputElement
      const caret = input.selectionEnd ?? input.value.length
      const digitsAfterCaret = sanitize(input.value.slice(caret)).length

      if (isInternational(input.value) && caret < input.value.length) {
        // The country code is being edited in front of a number: wait until it is complete
        this.result = null
        this.rawPhone = ''
        this.pendingText = input.value
        this.error = ''
        return
      }

      this.readPhone(input.value)
      if (this.pendingText) return

      const formatted = this.formattedPhone()
      input.value = formatted

      // Keep the caret right after the digit it followed, however the text was regrouped
      let digitsBeforeCaret = sanitize(formatted).length - digitsAfterCaret
      let position = 0
      while (digitsBeforeCaret > 0) {
        if (/\d/.test(formatted[position])) digitsBeforeCaret--
        position++
      }
      input.setSelectionRange(position, position)
    },

    readPhone(this: ZZLinkData, text: string): void {
      const dials = this.countries.map((c) => c.dial)
      const parsed = parsePhoneInput(text, this.selectedCountry().dial, dials)
      this.result = null

      if (parsed.kind === 'national') {
        this.countryIdx = dials.indexOf(parsed.dial)
        this.rawPhone = parsed.digits
        this.pendingText = ''
        this.error = ''
      } else {
        this.rawPhone = ''
        this.pendingText = parsed.text
        this.error = PENDING_ERRORS[parsed.kind]
      }
    },

    resolvePending(this: ZZLinkData): void {
      if (this.pendingText) this.readPhone(this.pendingText)
    },

    toggleCountry(this: ZZLinkData): void {
      this.countryOpen = !this.countryOpen
      if (!this.countryOpen) return
      // Alpine shows the list in a timer, and only a visible option takes the focus
      void this.$nextTick(() =>
        setTimeout(() => {
          countryOptions()[this.countryIdx]?.focus()
        }),
      )
    },

    closeCountries(this: ZZLinkData, shouldRefocus: boolean): void {
      if (!this.countryOpen) return
      this.countryOpen = false
      if (shouldRefocus) document.querySelector<HTMLElement>('#country-trigger')?.focus()
    },

    // Enter and Space need nothing here: the options are buttons
    onCountryKey(this: ZZLinkData, event: KeyboardEvent): void {
      if (event.key === 'Tab') {
        // From the button, the browser itself moves on to the next field
        this.closeCountries(true)
        return
      }

      const options = countryOptions()
      const current = options.indexOf(event.target as HTMLElement)
      const last = options.length - 1
      const targets: Partial<Record<string, number>> = {
        ArrowUp: Math.max(current - 1, 0),
        ArrowDown: Math.min(current + 1, last),
        Home: 0,
        End: last,
      }
      const target = targets[event.key]
      if (target === undefined) return
      event.preventDefault()
      options[target].focus()
    },

    selectCountry(this: ZZLinkData, idx: number): void {
      this.closeCountries(true)
      if (idx === this.countryIdx) return
      this.countryIdx = idx
      this.rawPhone = ''
      this.pendingText = ''
      this.result = null
      this.error = ''
    },

    toggleMessage(this: ZZLinkData): void {
      this.showMessage = !this.showMessage
      if (!this.showMessage) this.message = ''
    },

    generate(this: ZZLinkData): void {
      this.resolvePending()
      if (this.pendingText) {
        this.error ||= INCOMPLETE_ERROR
        this.result = null
        return
      }
      const country = this.selectedCountry()
      const min = country.code === 'BR' ? 10 : 7
      if (this.rawPhone.length < min) {
        this.error = INCOMPLETE_ERROR
        this.result = null
        return
      }
      const link = toWaUrl(`${country.dial}${this.rawPhone}`, this.message)
      const display = `+${country.dial} ${this.formattedPhone()}`
      this.result = { link, display }
      this.error = ''
      this.copied = false

      const item: HistoryItem = { id: String(Date.now()), link, display, ts: Date.now() }
      this.history = [item, ...this.history.filter((h) => h.link !== link)].slice(0, HISTORY_MAX)
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(this.history))
      } catch {
        /* quota exceeded */
      }
    },

    clearInput(this: ZZLinkData): void {
      this.rawPhone = ''
      this.pendingText = ''
      this.result = null
      this.error = ''
      this.message = ''
      this.showMessage = false
      this.showQr = false
      this.copied = false
    },

    async copyLink(this: ZZLinkData, text: string, shouldMarkCopied = false): Promise<void> {
      try {
        await navigator.clipboard.writeText(text)
        toastCtrl?.show('Link copiado!', 'success')
        if (!shouldMarkCopied) return
        this.copied = true
        setTimeout(() => {
          this.copied = false
        }, COPY_FEEDBACK_MS)
      } catch {
        toastCtrl?.show('Falha ao copiar.', 'error')
      }
    },

    openWhatsApp(this: ZZLinkData): void {
      if (this.result) window.open(this.result.link, '_blank', 'noopener,noreferrer')
    },

    async shareLink(this: ZZLinkData): Promise<void> {
      if (!this.result) return
      if ('share' in navigator) {
        try {
          await navigator.share({ title: 'Link do WhatsApp', url: this.result.link })
        } catch {
          /* cancelled */
        }
      } else {
        await this.copyLink(this.result.link, true)
      }
    },

    openQr(this: ZZLinkData): void {
      this.showQr = true
    },

    closeQr(this: ZZLinkData): void {
      this.showQr = false
    },

    downloadQrCode(): void {
      downloadQr('qr-container')
    },

    clearHistory(this: ZZLinkData): void {
      this.history = []
      void this.$nextTick(() => {
        focusHistory(-1)
      })
      try {
        localStorage.setItem(HISTORY_KEY, '[]')
      } catch {
        /* quota exceeded */
      }
    },

    deleteHistoryItem(this: ZZLinkData, id: string): void {
      const index = this.history.findIndex((h) => h.id === id)
      this.history = this.history.filter((h) => h.id !== id)
      void this.$nextTick(() => {
        focusHistory(Math.min(index, this.history.length - 1))
      })
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(this.history))
      } catch {
        /* quota exceeded */
      }
    },

    relativeTime(ts: number): string {
      const s = (Date.now() - ts) / 1000
      if (s < 60) return 'agora'
      if (s < 3600) return `há ${String(Math.floor(s / 60))} min`
      if (s < 86_400) return `há ${String(Math.floor(s / 3600))} h`
      if (s < 172_800) return 'ontem'
      return new Date(ts).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
    },
  }
})

Alpine.plugin(focus)
Alpine.start()
