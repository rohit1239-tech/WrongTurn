import { useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { notify } from './store'

export function Field({
  label,
  value,
  save,
  numeric = false,
  children,
}: {
  label: string
  value: string | number
  save: (value: string) => boolean
  numeric?: boolean
  children?: ReactNode
}) {
  const [draft, setDraft] = useState<string>()
  return (
    <label className="field">
      <span>{label}</span>
      <div>
        <input
          aria-label={label}
          inputMode={numeric ? 'decimal' : 'text'}
          maxLength={numeric ? 32 : 80}
          value={draft ?? value}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'Escape') {
              e.preventDefault()
              setDraft(undefined)
            }
          }}
          onBlur={() => {
            if (draft === undefined) return
            const text = draft.trim()
            if (!text) notify(label + ' cannot be blank.')
            else if (
              numeric &&
              (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(text) ||
                !Number.isFinite(Number(text)))
            )
              notify('Enter a finite number for ' + label + '.')
            else if (text !== String(value)) save(text)
            setDraft(undefined)
          }}
        />
        {children}
      </div>
    </label>
  )
}
export function Picker({
  label,
  value,
  change,
  children,
  disabled = false,
}: {
  label: string
  value: string
  change: (id: string) => void
  children: ReactNode
  disabled?: boolean
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <div>
        <select
          aria-label={label}
          disabled={disabled}
          value={value}
          onChange={(e) => change(e.target.value)}
        >
          {children}
        </select>
        <ChevronDown />
      </div>
    </label>
  )
}
export function Toggle({
  label,
  checked,
  change,
  children,
}: {
  label: string
  checked: boolean
  change: () => void
  children?: ReactNode
}) {
  return (
    <label className="toggle">
      {children}
      {label}
      <input type="checkbox" role="switch" checked={checked} onChange={change} />
    </label>
  )
}
