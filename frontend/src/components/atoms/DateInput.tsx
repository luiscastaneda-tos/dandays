export type DateInputSize = 'md' | 'sm'

const sizeStyles: Record<DateInputSize, string> = {
  md: 'h-[52px] rounded-field px-4 text-base',
  sm: 'h-10 rounded-xl px-3 text-sm',
}

export type DateInputProps = {
  id?: string
  name?: string
  value: string
  onValueChange: (value: string) => void
  min?: string
  max?: string
  size?: DateInputSize
  disabled?: boolean
  required?: boolean
  'aria-label'?: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
}

export function DateInput({
  id,
  name,
  value,
  onValueChange,
  min,
  max,
  size = 'md',
  disabled = false,
  required = false,
  'aria-label': ariaLabel,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
}: DateInputProps) {
  return (
    <input
      id={id}
      name={name}
      type="date"
      value={value}
      min={min}
      max={max}
      disabled={disabled}
      required={required}
      aria-label={ariaLabel}
      aria-invalid={ariaInvalid}
      aria-describedby={ariaDescribedBy}
      onChange={(event) => onValueChange(event.target.value)}
      className={`w-full border border-line bg-surface text-ink focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary aria-invalid:border-danger disabled:cursor-not-allowed disabled:opacity-70 ${sizeStyles[size]}`}
    />
  )
}
