import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser'
import { BarcodeFormat, DecodeHintType } from '@zxing/library'
import { Check, Link2, ScanLine, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { btnOutline, btnPrimary, input } from '../components/ui'
import { normalizeBarcode, vibrate } from '../lib/barcode'
import { arError } from '../lib/errors'
import { supabase } from '../lib/supabase'
import { LOW_STOCK, type InventoryRow, type Medicine } from '../lib/types'

type Item = { medicine: Medicine; quantity: number }

type Step =
  | { kind: 'scan' }
  | { kind: 'loading'; code: string }
  | { kind: 'found'; code: string; medicine: Medicine }
  | { kind: 'sold'; code: string; medicine: Medicine }
  | { kind: 'unknown'; code: string }
  | { kind: 'elsewhere'; code: string; medicine: Medicine }

const HINTS = new Map<DecodeHintType, unknown>([
  [DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.DATA_MATRIX]],
  [DecodeHintType.TRY_HARDER, true],
])

export default function BarcodeScanner({
  items,
  onClose,
  onStock,
  onLinked,
}: {
  items: Item[]
  onClose: () => void
  onStock: (row: InventoryRow) => void
  onLinked: (m: Medicine) => void
}) {
  const [step, setStep] = useState<Step>({ kind: 'scan' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [manual, setManual] = useState('')
  const [attempt, setAttempt] = useState(0)
  const video = useRef<HTMLVideoElement>(null)

  const qtyOf = (id: string) => items.find((i) => i.medicine.id === id)?.quantity ?? 0

  const lookup = useCallback(async (raw: string) => {
    const code = normalizeBarcode(raw)
    if (!code) { setAttempt((a) => a + 1); return setError('لم أتعرّف على هذا الباركود') }
    vibrate(20)
    setError(null)
    setStep({ kind: 'loading', code })
    const { data, error } = await supabase.from('medicines').select('*').eq('barcode', code).maybeSingle()
    if (error) { setError(arError(error)); return setStep({ kind: 'scan' }) }
    const med = data as Medicine | null
    if (!med) return setStep({ kind: 'unknown', code })
    const inMine = items.some((i) => i.medicine.id === med.id)
    setStep(inMine ? { kind: 'found', code, medicine: med } : { kind: 'elsewhere', code, medicine: med })
  }, [items])

  // الكاميرا تعمل فقط في مرحلة المسح
  const lookupRef = useRef(lookup)
  useEffect(() => { lookupRef.current = lookup }, [lookup])
  const scanning = step.kind === 'scan'

  useEffect(() => {
    if (!scanning || !video.current) return
    let controls: IScannerControls | null = null
    let stopped = false
    const reader = new BrowserMultiFormatReader(HINTS, { delayBetweenScanAttempts: 150 })
    reader
      .decodeFromConstraints({ video: { facingMode: { ideal: 'environment' } }, audio: false }, video.current, (result, _err, c) => {
        if (!result || stopped) return
        stopped = true
        c.stop()
        lookupRef.current(result.getText())
      })
      .then((c) => {
        controls = c
        if (stopped) c.stop()
        setCameraError(null)
      })
      .catch((e: unknown) => setCameraError(arError(e && typeof e === 'object' && 'name' in e ? { message: String(e.name) } : e)))
    return () => {
      stopped = true
      controls?.stop()
    }
  }, [scanning, attempt])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function sell(code: string, medicine: Medicine) {
    setBusy(true)
    setError(null)
    const { data, error } = await supabase.rpc('sell_medicine', { p_barcode: code })
    setBusy(false)
    if (error) return setError(arError(error))
    onStock(data as InventoryRow)
    vibrate(60)
    setStep({ kind: 'sold', code, medicine })
  }

  async function link(code: string, medicine: Medicine) {
    setBusy(true)
    setError(null)
    const { data, error } = await supabase.rpc('link_barcode', { p_medicine_id: medicine.id, p_barcode: code })
    setBusy(false)
    if (error) return setError(arError(error))
    const linked = data as Medicine
    onLinked(linked)
    await sell(code, linked)
  }

  function submitManual(e: FormEvent) {
    e.preventDefault()
    if (manual.trim()) lookup(manual)
  }

  function again() {
    setManual('')
    setError(null)
    setStep({ kind: 'scan' })
  }

  const unlinked = items.filter((i) => !i.medicine.barcode)

  return (
    <div role="dialog" aria-modal="true" aria-label="البيع بالباركود"
      className="fixed inset-0 z-50 flex items-end justify-center bg-fg/60 sm:items-center sm:p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()}
        className="rise flex max-h-[92svh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl bg-surface sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="flex items-center gap-2 font-semibold"><ScanLine aria-hidden className="size-5 text-primary" /> البيع بالباركود</h2>
          <button type="button" aria-label="إغلاق" onClick={onClose} className="grid size-9 place-items-center rounded-lg hover:bg-bg">
            <X aria-hidden className="size-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-4">
          {scanning && (
            <>
              <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-fg">
                <video ref={video} muted playsInline className="h-full w-full object-cover" />
                {/* إطار التصويب */}
                <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
                  <div className="relative h-[46%] w-[72%] rounded-lg shadow-[0_0_0_9999px_rgb(28_28_26/0.45)]">
                    {['top-0 start-0 border-t-4 border-s-4 rounded-ss-lg', 'top-0 end-0 border-t-4 border-e-4 rounded-se-lg',
                      'bottom-0 start-0 border-b-4 border-s-4 rounded-es-lg', 'bottom-0 end-0 border-b-4 border-e-4 rounded-ee-lg'].map((c) => (
                      <span key={c} className={`absolute size-7 border-accent ${c}`} />
                    ))}
                  </div>
                </div>
                {cameraError && (
                  <p className="absolute inset-x-3 bottom-3 rounded-lg bg-surface px-3 py-2 text-sm text-closed">{cameraError}</p>
                )}
              </div>
              <p className="mt-2 text-center text-sm text-fg-muted">وجّه الكاميرا إلى باركود العلبة (EAN-13 أو DataMatrix)</p>
            </>
          )}

          {step.kind === 'loading' && <p className="py-10 text-center text-fg-muted">جارٍ البحث عن <span dir="ltr">{step.code}</span>…</p>}

          {(step.kind === 'found' || step.kind === 'sold') && (() => {
            const q = qtyOf(step.medicine.id)
            return (
              <div className="fade-in text-center">
                {step.kind === 'sold' && (
                  <p className="badge-in mx-auto mb-3 flex w-fit items-center gap-1.5 rounded-full bg-open px-3 py-1 text-sm font-semibold text-white">
                    <Check aria-hidden className="size-4" /> تم البيع
                  </p>
                )}
                <p dir="ltr" className="text-xl font-semibold">{step.medicine.name}</p>
                <p dir="ltr" className="text-sm text-fg-muted">{step.medicine.dci} · {step.medicine.form}</p>
                <p className="mt-4 text-sm text-fg-muted">في المخزون</p>
                <p className={`text-4xl font-bold tabular-nums ${q === 0 ? 'text-closed' : q <= LOW_STOCK ? 'text-closed' : 'text-fg'}`}>
                  {q}
                </p>
                {q === 0 && <p className="badge-in mx-auto mt-1 w-fit rounded-full bg-closed px-2 py-0.5 text-xs font-semibold text-white">نفد</p>}

                {step.kind === 'found' ? (
                  <button type="button" disabled={busy || q === 0} onClick={() => sell(step.code, step.medicine)}
                    className={`${btnPrimary} mt-5 w-full py-4 text-lg`}>
                    {busy ? 'لحظة…' : 'بيع علبة'}
                  </button>
                ) : (
                  <div className="mt-5 grid grid-cols-2 gap-2">
                    <button type="button" disabled={busy || q === 0} onClick={() => sell(step.code, step.medicine)} className={`${btnOutline} py-3`}>
                      بيع علبة أخرى
                    </button>
                    <button type="button" onClick={again} className={`${btnPrimary} py-3`}>مسح التالي</button>
                  </div>
                )}
              </div>
            )
          })()}

          {step.kind === 'elsewhere' && (
            <div className="fade-in text-center">
              <p dir="ltr" className="text-xl font-semibold">{step.medicine.name}</p>
              <p className="mt-2 text-fg-muted">هذا الدواء ليس في مخزونك. أضفه من البحث أولاً.</p>
            </div>
          )}

          {step.kind === 'unknown' && (
            <div className="fade-in">
              <p className="font-semibold">باركود غير مرتبط: <span dir="ltr" className="font-mono">{step.code}</span></p>
              <p className="text-sm text-fg-muted">اختر الدواء الذي تحمله لربطه بهذا الباركود ثم بيعه.</p>
              {unlinked.length === 0 ? (
                <p className="mt-3 rounded-lg bg-bg p-3 text-sm text-fg-muted">كل أدوية مخزونك مرتبطة بباركود. أضف الدواء إلى مخزونك أولاً.</p>
              ) : (
                <ul className="mt-3 divide-y divide-line rounded-lg border border-line">
                  {unlinked.map(({ medicine: m, quantity: q }) => (
                    <li key={m.id}>
                      <button type="button" disabled={busy} onClick={() => link(step.code, m)}
                        className="flex w-full items-center gap-3 px-3 py-3 text-start hover:bg-bg disabled:opacity-50">
                        <Link2 aria-hidden className="size-4 shrink-0 text-primary" />
                        <span className="min-w-0 flex-1">
                          <span dir="ltr" className="block truncate font-medium">{m.name}</span>
                          <span dir="ltr" className="block text-sm text-fg-muted">{m.dci}</span>
                        </span>
                        <span className="text-sm tabular-nums text-fg-muted">{q}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {error && <p role="alert" className="mt-3 text-center text-sm text-closed">{error}</p>}

          {step.kind !== 'scan' && step.kind !== 'loading' && step.kind !== 'sold' && (
            <button type="button" onClick={again} className="mt-4 w-full text-sm font-medium text-primary hover:underline">مسح باركود آخر</button>
          )}

          {(scanning || step.kind === 'sold') && (
            <form onSubmit={submitManual} className="mt-4 flex gap-2">
              <input aria-label="رقم الباركود يدوياً" placeholder="أو أدخل الرقم يدوياً" inputMode="numeric" dir="ltr"
                className={`${input} text-left font-mono`} value={manual} onChange={(e) => setManual(e.target.value)} />
              <button type="submit" className={btnOutline}>بحث</button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
