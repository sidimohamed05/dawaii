import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type Lang = 'ar' | 'fr' | 'en'
type Vars = Record<string, string | number>

/** المفتاح هو النص العربي نفسه: إن نقصت ترجمة يظهر العربي */
const DICT: Record<Exclude<Lang, 'ar'>, Record<string, string>> = {
  fr: {
    'مباشر': 'En direct',
    'جارٍ التحميل…': 'Chargement…',
    'نواكشوط': 'Nouakchott',
    'ابحث عن دواء': 'Rechercher un médicament',
    'ابحث عن دواء… مثلاً Doliprane': 'Rechercher un médicament… ex. Doliprane',
    'مسح البحث': 'Effacer',
    'لا يوجد دواء بهذا الاسم في الكتالوج.': 'Aucun médicament de ce nom dans le catalogue.',
    'قائمة الصيدليات': 'Liste des pharmacies',
    'طيّ القائمة': 'Réduire la liste',
    'توسيع القائمة': 'Agrandir la liste',
    '{n} صيدلية لديها {med} · {open} مفتوحة': '{n} pharmacie(s) avec {med} · {open} ouverte(s)',
    '{n} صيدلية مسجّلة': '{n} pharmacie(s) inscrite(s)',
    'لا توجد صيدلية مفتوحة فيها هذا الدواء الآن.': 'Aucune pharmacie ouverte n’a ce médicament en ce moment.',
    ' هذه صيدليات مغلقة لديها الدواء:': ' Pharmacies fermées qui l’ont :',
    'لا توجد صيدليات مسجّلة بعد.': 'Aucune pharmacie inscrite pour l’instant.',
    '{name} انضمّت إلى دوائي': '{name} a rejoint Dawaï',
    '{name} فتحت الآن': '{name} vient d’ouvrir',
    '{name} أغلقت': '{name} a fermé',
    '{med} توفّر الآن في {name}': '{med} disponible chez {name}',
    '{med} نفد في {name}': '{med} épuisé chez {name}',
    'مفتوحة الآن': 'Ouverte',
    'مغلقة': 'Fermée',
    'مفتوحة': 'Ouverte',
    'متوفر': 'Disponible',
    'واتساب': 'WhatsApp',
    'اتصال': 'Appeler',
    'الاتجاهات': 'Itinéraire',
    'السلام عليكم، هل يتوفر لديكم دواء {med}؟': 'Bonjour, avez-vous {med} en stock ?',
    'السلام عليكم، هل صيدليتكم مفتوحة الآن؟': 'Bonjour, votre pharmacie est-elle ouverte ?',
    'صيدلية': 'pharmacie',
    // /pro
    'فضاء الصيدلي': 'Espace pharmacien',
    'خروج': 'Déconnexion',
    'صيدليتي': 'Ma pharmacie',
    'الحالة': 'Statut',
    'الأدوية': 'Médicaments',
    'قليل / نفد': 'Bas / épuisé',
    'الصيدلية مغلقة': 'Pharmacie fermée',
    'مفتوحة الآن · يراها المواطنون': 'Ouverte · visible par les citoyens',
    'صيدليتك ظاهرة الآن على خريطة المواطنين باللون الأخضر.': 'Votre pharmacie apparaît en vert sur la carte.',
    'المواطنون يرون صيدليتك مغلقة على الخريطة.': 'Les citoyens voient votre pharmacie fermée.',
    'أنا في الصيدلية الآن': 'Je suis à la pharmacie',
    'أغلقت الصيدلية': 'J’ai fermé la pharmacie',
    'لحظة…': 'Un instant…',
    'المخزون': 'Stock',
    'ابحث في الكتالوج لإضافة دواء…': 'Chercher dans le catalogue…',
    'مسح الباركود': 'Scanner',
    'مسح': 'Scanner',
    'الكمية': 'Quantité',
    'إضافة': 'Ajouter',
    'بيع': 'Vendre',
    'نفد': 'Épuisé',
    'قليل': 'Bas',
    'مخزونك فارغ. ابحث عن دواء أعلاه لإضافته.': 'Stock vide. Cherchez un médicament ci-dessus.',
    'تسجيل الدخول': 'Connexion',
    'إنشاء حساب صيدلي': 'Créer un compte pharmacien',
    'البريد الإلكتروني': 'E-mail',
    'كلمة السر': 'Mot de passe',
    'دخول': 'Se connecter',
    'إنشاء الحساب': 'Créer le compte',
    'ليس لديك حساب؟ أنشئ حساباً': 'Pas de compte ? Créez-en un',
    'لديك حساب؟ سجّل الدخول': 'Déjà un compte ? Connectez-vous',
    'سجّل صيدليتك': 'Enregistrez votre pharmacie',
    'تسجيل الصيدلية': 'Enregistrer',
  },
  en: {
    'مباشر': 'Live',
    'جارٍ التحميل…': 'Loading…',
    'نواكشوط': 'Nouakchott',
    'ابحث عن دواء': 'Search a medicine',
    'ابحث عن دواء… مثلاً Doliprane': 'Search a medicine… e.g. Doliprane',
    'مسح البحث': 'Clear',
    'لا يوجد دواء بهذا الاسم في الكتالوج.': 'No medicine with this name in the catalogue.',
    'قائمة الصيدليات': 'Pharmacy list',
    'طيّ القائمة': 'Collapse list',
    'توسيع القائمة': 'Expand list',
    '{n} صيدلية لديها {med} · {open} مفتوحة': '{n} pharmacies with {med} · {open} open',
    '{n} صيدلية مسجّلة': '{n} registered pharmacies',
    'لا توجد صيدلية مفتوحة فيها هذا الدواء الآن.': 'No open pharmacy has this medicine right now.',
    ' هذه صيدليات مغلقة لديها الدواء:': ' Closed pharmacies that have it:',
    'لا توجد صيدليات مسجّلة بعد.': 'No pharmacies registered yet.',
    '{name} انضمّت إلى دوائي': '{name} joined Dawaï',
    '{name} فتحت الآن': '{name} just opened',
    '{name} أغلقت': '{name} closed',
    '{med} توفّر الآن في {name}': '{med} now available at {name}',
    '{med} نفد في {name}': '{med} sold out at {name}',
    'مفتوحة الآن': 'Open now',
    'مغلقة': 'Closed',
    'مفتوحة': 'Open',
    'متوفر': 'In stock',
    'واتساب': 'WhatsApp',
    'اتصال': 'Call',
    'الاتجاهات': 'Directions',
    'السلام عليكم، هل يتوفر لديكم دواء {med}؟': 'Hello, do you have {med} in stock?',
    'السلام عليكم، هل صيدليتكم مفتوحة الآن؟': 'Hello, is your pharmacy open now?',
    'صيدلية': 'pharmacy',
    'فضاء الصيدلي': 'Pharmacist space',
    'خروج': 'Sign out',
    'صيدليتي': 'My pharmacy',
    'الحالة': 'Status',
    'الأدوية': 'Medicines',
    'قليل / نفد': 'Low / out',
    'الصيدلية مغلقة': 'Pharmacy closed',
    'مفتوحة الآن · يراها المواطنون': 'Open now · visible to citizens',
    'صيدليتك ظاهرة الآن على خريطة المواطنين باللون الأخضر.': 'Your pharmacy shows in green on the citizen map.',
    'المواطنون يرون صيدليتك مغلقة على الخريطة.': 'Citizens see your pharmacy as closed.',
    'أنا في الصيدلية الآن': 'I’m at the pharmacy now',
    'أغلقت الصيدلية': 'I closed the pharmacy',
    'لحظة…': 'One moment…',
    'المخزون': 'Stock',
    'ابحث في الكتالوج لإضافة دواء…': 'Search the catalogue to add…',
    'مسح الباركود': 'Scan barcode',
    'مسح': 'Scan',
    'الكمية': 'Quantity',
    'إضافة': 'Add',
    'بيع': 'Sell',
    'نفد': 'Out',
    'قليل': 'Low',
    'مخزونك فارغ. ابحث عن دواء أعلاه لإضافته.': 'Your stock is empty. Search above to add a medicine.',
    'تسجيل الدخول': 'Sign in',
    'إنشاء حساب صيدلي': 'Create a pharmacist account',
    'البريد الإلكتروني': 'Email',
    'كلمة السر': 'Password',
    'دخول': 'Sign in',
    'إنشاء الحساب': 'Create account',
    'ليس لديك حساب؟ أنشئ حساباً': 'No account? Create one',
    'لديك حساب؟ سجّل الدخول': 'Have an account? Sign in',
    'سجّل صيدليتك': 'Register your pharmacy',
    'تسجيل الصيدلية': 'Register',
  },
}

function openNoun(n: number, lang: Lang) {
  if (lang === 'fr') return n > 1 ? 'pharmacies ouvertes' : 'pharmacie ouverte'
  if (lang === 'en') return n === 1 ? 'pharmacy open now' : 'pharmacies open now'
  if (n === 1) return 'صيدلية مفتوحة الآن'
  if (n === 2) return 'صيدليتان مفتوحتان الآن'
  if (n >= 3 && n <= 10) return 'صيدليات مفتوحة الآن'
  return 'صيدلية مفتوحة الآن'
}

type I18n = {
  lang: Lang
  dir: 'rtl' | 'ltr'
  setLang: (l: Lang) => void
  t: (key: string, vars?: Vars) => string
  openNoun: (n: number) => string
}

const Ctx = createContext<I18n | null>(null)
const STORAGE_KEY = 'dawai.lang'

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'ar' || saved === 'fr' || saved === 'en') return saved
  } catch { /* localStorage indisponible */ }
  return 'ar'
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang)
  const dir = lang === 'ar' ? 'rtl' : 'ltr'

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = dir
  }, [lang, dir])

  const setLang = useCallback((l: Lang) => {
    setLangState(l)
    try { localStorage.setItem(STORAGE_KEY, l) } catch { /* ignore */ }
  }, [])

  const t = useCallback((key: string, vars?: Vars) => {
    let s = lang === 'ar' ? key : DICT[lang][key] ?? key
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v))
    return s
  }, [lang])

  const value = useMemo(() => ({ lang, dir, setLang, t, openNoun: (n: number) => openNoun(n, lang) }), [lang, dir, setLang, t]) as I18n
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useI18n() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useI18n outside I18nProvider')
  return v
}
