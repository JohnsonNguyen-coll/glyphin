'use client'

import * as Select from '@radix-ui/react-select'
import { Check, ChevronDown, ChevronUp } from 'lucide-react'

type Option<Value extends string> = { value: Value; label: string; detail?: string }

export function Dropdown<Value extends string>({
  options, value, onChange, id, label, descriptionId, placeholder, disabled, required,
}: {
  options: readonly Option<Value>[]
  value: Value | undefined
  onChange: (value: Value) => void
  id?: string
  label?: string
  descriptionId?: string
  placeholder?: string
  disabled?: boolean
  required?: boolean
}) {
  const current = options.find(option => option.value === value)

  return <Select.Root value={current ? 'option:' + current.value : ''} onValueChange={next => {
    const option = options.find(item => 'option:' + item.value === next)
    if (option) onChange(option.value)
  }} disabled={disabled} required={required}>
    <Select.Trigger id={id} aria-label={label} aria-describedby={descriptionId}
      className="text-input dropdown-trigger">
      <span className="dropdown-value"><Select.Value placeholder={placeholder}>{current?.label}</Select.Value></span>
      <Select.Icon asChild><ChevronDown size={16} aria-hidden="true" /></Select.Icon>
    </Select.Trigger>
    <Select.Portal>
      <Select.Content className="dropdown-content" position="popper" align="start" sideOffset={7} collisionPadding={12}>
        <Select.ScrollUpButton className="dropdown-scroll"><ChevronUp size={16} aria-hidden="true" /></Select.ScrollUpButton>
        <Select.Viewport className="dropdown-options">
          {options.map(option => <Select.Item className="dropdown-option" key={option.value}
            value={'option:' + option.value} textValue={option.label}>
            <div className="dropdown-option-text">
              <Select.ItemText>{option.label}</Select.ItemText>
              {option.detail && <span className="dropdown-detail" aria-hidden="true">{option.detail}</span>}
            </div>
            <Select.ItemIndicator className="dropdown-check"><Check size={16} aria-hidden="true" /></Select.ItemIndicator>
          </Select.Item>)}
        </Select.Viewport>
        <Select.ScrollDownButton className="dropdown-scroll"><ChevronDown size={16} aria-hidden="true" /></Select.ScrollDownButton>
      </Select.Content>
    </Select.Portal>
  </Select.Root>
}
