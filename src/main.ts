import './style.css'
import Alpine from '@alpinejs/csp'
import focus from '@alpinejs/focus'
import { createZzlink } from './zzlink'

Alpine.data('zzlink', createZzlink)
Alpine.plugin(focus)
Alpine.start()
