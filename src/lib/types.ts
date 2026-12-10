export type Pharmacy = {
  id: string
  name: string
  quartier: string
  phone: string
  lat: number
  lng: number
  owner_id: string
  is_open: boolean
  created_at: string
  updated_at: string
}

export type Medicine = {
  id: string
  name: string
  dci: string
  form: string
  barcode: string | null
}

export type InventoryRow = {
  pharmacy_id: string
  medicine_id: string
  quantity: number
  updated_at: string
}

export const LOW_STOCK = 5

export const MOUGHATAAS = [
  'تفرغ زينة',
  'لكصر',
  'تيارت',
  'دار النعيم',
  'توجنين',
  'السبخة',
  'الميناء',
  'عرفات',
  'الرياض',
] as const

export const NOUAKCHOTT: [number, number] = [18.0858, -15.9785]
