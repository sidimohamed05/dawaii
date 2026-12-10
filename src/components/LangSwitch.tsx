import { useI18n, type Lang } from '../lib/i18n'

const LANGS: Array<[Lang, string, string]> = [['ar', 'ع', 'العربية'], ['fr', 'FR', 'Français'], ['en', 'EN', 'English']]

export default function LangSwitch({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  const { lang, setLang } = useI18n()
  const onDark = tone === 'dark'
  return (
    <div role="group" aria-label="Language" dir="ltr"
      className={`inline-flex shrink-0 rounded-full p-0.5 text-xs font-bold ${onDark ? 'bg-white/10 ring-1 ring-inset ring-white/20' : 'bg-bg ring-1 ring-inset ring-line'}`}>
      {LANGS.map(([code, short, full]) => {
        const active = lang === code
        return (
          <button key={code} type="button" lang={code} aria-label={full} aria-pressed={active} onClick={() => setLang(code)}
            className={`min-w-8 rounded-full px-2 py-1 transition-colors ${
              active ? (onDark ? 'bg-white text-primary' : 'bg-primary text-white') : onDark ? 'text-white/80 hover:text-white' : 'text-fg-muted hover:text-fg'
            }`}>
            {short}
          </button>
        )
      })}
    </div>
  )
}
