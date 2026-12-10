/** "X صيدليات مفتوحة الآن" بقواعد العدد العربية */
export function openPharmaciesLabel(n: number) {
  if (n === 0) return 'لا صيدلية مفتوحة الآن'
  if (n === 1) return 'صيدلية واحدة مفتوحة الآن'
  if (n === 2) return 'صيدليتان مفتوحتان الآن'
  if (n <= 10) return `${n} صيدليات مفتوحة الآن`
  return `${n} صيدلية مفتوحة الآن`
}
