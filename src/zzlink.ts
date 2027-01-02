import { COUNTRIES, formatNational, minDigits, placeholderFor, type Country } from './countries'
import { addToHistory, loadHistory, relativeTime, saveHistory, type HistoryItem } from './history'
import { sanitize, isInternational, parsePhoneInput, parseWaUrl, toWaUrl } from './phone'
import { renderQr, clearQr, downloadQr } from './qr'
import { createToastController, type ToastType } from './toast'

// ── Types ─────────────────────────────────────────────────────────────────────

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
  canPaste: boolean
  // Whether the number in the field is the pasted one, with no link yet
  isPasted: boolean
  init(): void
  selectedCountry(): Country
  phonePlaceholder(): string
  formattedPhone(): string
  status(): string
  onPhoneInput(event: Event): void
  readPhone(text: string): void
  resolvePending(): void
  pastePhone(): Promise<void>
  toggleCountry(): void
  selectCountry(idx: number): void
  closeCountries(shouldRefocus: boolean): void
  onCountryKey(event: KeyboardEvent): void
  toggleMessage(): void
  buildResult(): boolean
  generate(): void
  reopenLink(link: string): void
  clearInput(): void
  copyLink(text: string): Promise<void>
  openWhatsApp(): void
  shareLink(): Promise<void>
  openQr(): void
  closeQr(): void
  downloadQrCode(): void
  clearHistory(): void
  deleteHistoryItem(id: string): void
  relativeTime(ts: number): string
}

// What the methods see as `this`: the state plus what Alpine adds to it.
export interface ZZLinkData extends ZZLinkState {
  $watch(prop: string, callback: (value: unknown) => void): void
  $nextTick(callback: () => void): Promise<void>
}

// ── Constants ─────────────────────────────────────────────────────────────────

const COPY_FEEDBACK_MS = 1600
// Paste and clear take each other's place: the second press of a double one is ignored
const DOUBLE_PRESS_MS = 500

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

// Alpine shows the result in a timer, and only a visible element takes the focus
function showAndFocus(selector: string): void {
  setTimeout(() => {
    const target = document.querySelector<HTMLElement>(selector)
    target?.scrollIntoView({ block: 'nearest' })
    target?.focus({ preventScroll: true })
  })
}

// Saves a click on computers. On touch screens the keyboard would cover the page.
function focusPhoneAtStart(): void {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
  const focused = document.activeElement
  if (focused && focused !== document.body) return
  document.querySelector<HTMLElement>('#phone')?.focus({ preventScroll: true })
}

// ── Component ─────────────────────────────────────────────────────────────────

export function createZzlink(): ZZLinkState {
  let toastCtrl: ReturnType<typeof createToastController> | null = null
  let qrRequest = 0
  let swappedAt = 0
  const isDoublePress = (): boolean => Date.now() - swappedAt < DOUBLE_PRESS_MS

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
    canPaste: false,
    isPasted: false,

    init(this: ZZLinkData): void {
      this.history = loadHistory()
      // Older browsers cannot read the clipboard, and without HTTPS there is none
      this.canPaste = 'readText' in ((navigator as Partial<Navigator>).clipboard ?? {})

      toastCtrl = createToastController(
        ({ message, type }) => {
          this.toast = message
          this.toastType = type
        },
        () => {
          this.toast = ''
        },
      )

      // Drop the link when it no longer matches what is on the screen. Reopening a link also
      // changes the message, but then the two still match.
      this.$watch('message', () => {
        const number = `${this.selectedCountry().dial}${this.rawPhone}`
        if (this.result?.link !== toWaUrl(number, this.message)) this.result = null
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

      focusPhoneAtStart()
    },

    selectedCountry(this: ZZLinkData): Country {
      return this.countries[this.countryIdx]
    },

    phonePlaceholder(this: ZZLinkData): string {
      return placeholderFor(this.selectedCountry())
    },

    formattedPhone(this: ZZLinkData): string {
      if (this.pendingText) return this.pendingText
      return formatNational(this.selectedCountry(), sanitize(this.rawPhone))
    },

    // What screen readers announce
    status(this: ZZLinkData): string {
      if (this.result) return `Link pronto para ${this.result.display}`
      if (!this.isPasted || !this.rawPhone) return ''
      return `Número colado: +${this.selectedCountry().dial} ${this.formattedPhone()}`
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
      this.isPasted = false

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

    // Only fills in the number: the user checks it before generating the link
    async pastePhone(this: ZZLinkData): Promise<void> {
      if (isDoublePress()) return
      // Something may be typed, or pasted by a second press, while the browser asks for permission
      const isFilled = (): boolean => this.rawPhone !== '' || this.pendingText !== ''
      let text: string
      try {
        text = await navigator.clipboard.readText()
      } catch {
        if (isFilled()) return
        toastCtrl?.show('Não foi possível colar. Cole direto no campo.', 'error')
        return
      }

      if (isFilled()) return

      // A text without digits, or with a country code alone, leaves the field empty
      if (/\d/.test(text.normalize('NFKC'))) this.readPhone(text)
      if (!isFilled()) {
        toastCtrl?.show('Nenhum número para colar.', 'error')
        return
      }

      this.isPasted = true
      swappedAt = Date.now()
      // The user may have moved on to the message while the browser asked for permission
      const focused = document.activeElement
      if (focused && focused !== document.body && !focused.closest('.zz-phone-wrap')) return
      // The paste button is gone. The field would open the keyboard of a phone.
      void this.$nextTick(() => {
        document.querySelector<HTMLElement>('#generate')?.focus()
      })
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

    // Shows the link for what is in the fields, or the reason why there is none
    buildResult(this: ZZLinkData): boolean {
      this.resolvePending()
      const country = this.selectedCountry()
      if (this.pendingText || this.rawPhone.length < minDigits(country)) {
        this.error ||= INCOMPLETE_ERROR
        this.result = null
        return false
      }
      const link = toWaUrl(`${country.dial}${this.rawPhone}`, this.message)
      const display = `+${country.dial} ${this.formattedPhone()}`
      this.result = { link, display }
      this.isPasted = false
      this.error = ''
      this.copied = false
      return true
    },

    generate(this: ZZLinkData): void {
      if (!this.buildResult() || !this.result) return
      const { link, display } = this.result
      const now = Date.now()
      this.history = addToHistory(this.history, { id: String(now), link, display, ts: now })
      saveHistory(this.history)
    },

    // Brings a recent link back as if it had been typed, without touching the history
    reopenLink(this: ZZLinkData, link: string): void {
      const { number, message } = parseWaUrl(link)
      this.message = message
      this.showMessage = message !== ''
      this.readPhone(`+${number}`)
      const target = this.buildResult() ? '#result' : '#phone'
      void this.$nextTick(() => {
        showAndFocus(target)
      })
    },

    clearInput(this: ZZLinkData): void {
      if (isDoublePress()) return
      swappedAt = Date.now()
      this.rawPhone = ''
      this.pendingText = ''
      this.result = null
      this.error = ''
      this.message = ''
      this.showMessage = false
      this.showQr = false
      this.copied = false
    },

    async copyLink(this: ZZLinkData, text: string): Promise<void> {
      try {
        await navigator.clipboard.writeText(text)
        toastCtrl?.show('Link copiado!', 'success')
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
        await this.copyLink(this.result.link)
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
      saveHistory(this.history)
    },

    deleteHistoryItem(this: ZZLinkData, id: string): void {
      const index = this.history.findIndex((h) => h.id === id)
      this.history = this.history.filter((h) => h.id !== id)
      void this.$nextTick(() => {
        focusHistory(Math.min(index, this.history.length - 1))
      })
      saveHistory(this.history)
    },

    relativeTime(ts: number): string {
      return relativeTime(ts)
    },
  }
}
