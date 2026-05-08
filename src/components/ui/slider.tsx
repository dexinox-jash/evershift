import * as React from "react"
import { cn } from "@/lib/utils"

export interface SliderProps {
  value?: number[]
  defaultValue?: number[]
  onValueChange?: (value: number[]) => void
  min?: number
  max?: number
  step?: number
  disabled?: boolean
  className?: string
}

const Slider = React.forwardRef<HTMLDivElement, SliderProps>(
  ({ value, defaultValue, onValueChange, min = 0, max = 100, step = 1, disabled, className }, ref) => {
    const [internalValue, setInternalValue] = React.useState<number[]>(
      defaultValue || [min]
    )
    
    const currentValue = value !== undefined ? value : internalValue
    
    const handleChange = (index: number, newValue: number) => {
      const newValues = [...currentValue]
      newValues[index] = newValue
      
      if (value === undefined) {
        setInternalValue(newValues)
      }
      onValueChange?.(newValues)
    }
    
    return (
      <div ref={ref} className={cn("relative flex w-full items-center", className)}>
        {currentValue.map((val, index) => (
          <input
            key={index}
            type="range"
            min={min}
            max={max}
            step={step}
            value={val}
            disabled={disabled}
            onChange={(e) => handleChange(index, Number(e.target.value))}
            className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer dark:bg-slate-800 accent-slate-900"
          />
        ))}
      </div>
    )
  }
)
Slider.displayName = "Slider"

export { Slider }
