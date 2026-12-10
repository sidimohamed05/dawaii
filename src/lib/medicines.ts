import type { Medicine } from './types'

/** بحث بالاسم التجاري أو الـ DCI أو الباركود */
export function matchesMedicine(m: Medicine, q: string) {
  const s = q.trim().toLowerCase()
  return !s || m.name.toLowerCase().includes(s) || m.dci.toLowerCase().includes(s) || m.barcode === s
}
