import { useState } from 'react'

/** رقم يتدحرج للأعلى عند الزيادة وللأسفل عند النقص */
export default function RollingNumber({ value, className = '' }: { value: number; className?: string }) {
  const [prev, setPrev] = useState(value)
  const [dir, setDir] = useState<'roll-up' | 'roll-down' | ''>('')
  if (value !== prev) {
    setDir(value > prev ? 'roll-up' : 'roll-down')
    setPrev(value)
  }
  return (
    <span className={`inline-block overflow-hidden tabular-nums ${className}`}>
      <span key={value} className={`inline-block ${dir}`}>{value}</span>
    </span>
  )
}
