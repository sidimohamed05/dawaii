/**
 * يطبّع نص الباركود:
 * - EAN-13 / EAN-8: الأرقام كما هي.
 * - DataMatrix GS1 (علب الأدوية): نستخرج GTIN من المعرّف (01)، ونحذف الصفر البادئ ليطابق EAN-13.
 */
export function normalizeBarcode(raw: string): string | null {
  // eslint-disable-next-line no-control-regex
  const text = raw.replace(/^\]d2/, '').replace(/[\x00-\x1f]/g, '').trim()
  const gs1 = /^01(\d{14})/.exec(text)
  if (gs1) return gs1[1].startsWith('0') ? gs1[1].slice(1) : gs1[1]
  const digits = text.replace(/\s/g, '')
  return /^\d{8,14}$/.test(digits) ? digits : null
}

export function vibrate(ms = 40) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(ms)
}
