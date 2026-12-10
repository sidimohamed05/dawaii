const MESSAGES: Array<[string, string]> = [
  ['not_authenticated', 'يجب تسجيل الدخول أولاً'],
  ['no_pharmacy', 'لا توجد صيدلية مرتبطة بحسابك'],
  ['pharmacy_already_exists', 'لديك صيدلية مسجّلة بالفعل'],
  ['invalid_quantity', 'كمية غير صالحة'],
  ['out_of_stock', 'الكمية غير كافية في المخزون'],
  ['unknown_barcode', 'باركود غير معروف'],
  ['medicine_or_barcode_required', 'اختر دواءً أولاً'],
  ['invalid_barcode', 'رقم الباركود غير صالح'],
  ['not_in_inventory', 'هذا الدواء ليس في مخزونك'],
  ['already_has_barcode', 'هذا الدواء مرتبط بباركود آخر'],
  ['barcode_taken', 'هذا الباركود مرتبط بدواء آخر'],
  ['NotAllowedError', 'اسمح بالوصول إلى الكاميرا من إعدادات المتصفح'],
  ['NotFoundError', 'لا توجد كاميرا على هذا الجهاز'],
  ['NotReadableError', 'الكاميرا مستخدمة من تطبيق آخر'],
  ['pharmacies_phone_check', 'رقم الهاتف غير صالح'],
  ['Invalid login credentials', 'البريد أو كلمة السر غير صحيحة'],
  ['User already registered', 'هذا البريد مسجّل بالفعل، سجّل الدخول'],
  ['Password should be', 'كلمة السر قصيرة جداً (6 أحرف على الأقل)'],
  ['Unable to validate email', 'البريد الإلكتروني غير صالح'],
  ['Failed to fetch', 'تعذّر الاتصال بالخادم، تحقّق من الإنترنت'],
]

export function arError(error: unknown): string {
  const msg =
    error && typeof error === 'object' && 'message' in error ? String(error.message) : String(error ?? '')
  for (const [key, ar] of MESSAGES) if (msg.includes(key)) return ar
  return 'حدث خطأ، حاول مجدداً'
}
