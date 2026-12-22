import Icon from '../Icon.jsx'
import { cap, colorName } from '../../config/brand.js'

/** "<  Sole  2/3  >" : steps through the parts of the product (same idea as Nike By You). */
export function PartStepper({ parts, selected, onSelect }) {
  const i = Math.max(0, parts.indexOf(selected))
  const go = (d) => onSelect(parts[(i + d + parts.length) % parts.length])
  return (
    <div className="stepper" role="group" aria-label="Choose the part to edit">
      <button type="button" className="step-btn" aria-label="Previous part" onClick={() => go(-1)}>
        <Icon name="arrowLeft" />
      </button>
      <p className="step-label" aria-live="polite">
        <strong>{cap(selected)}</strong> <span className="muted">{i + 1}/{parts.length}</span>
      </p>
      <button type="button" className="step-btn" aria-label="Next part" onClick={() => go(1)}>
        <Icon name="arrowRight" />
      </button>
    </div>
  )
}

/** Round colour swatches. The selected colour's NAME is always printed (never colour-only). */
export function SwatchRow({ colors, value, onChange }) {
  const current = String(value || '').toUpperCase()
  return (
    <div className="swatch-row">
      <div className="swatches" role="radiogroup" aria-label="Colour">
        {colors.map((c) => {
          const on = c.toUpperCase() === current
          return (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={colorName(c)}
              title={colorName(c)}
              className={`swatch ${on ? 'is-selected' : ''}`}
              style={{ '--sw': c }}
              onClick={() => onChange(c)}
            >
              {on && <Icon name="check" size={14} strokeWidth={2.6} className="swatch-check" />}
            </button>
          )
        })}
      </div>
      <p className="swatch-name" aria-live="polite">{colorName(value)}</p>
    </div>
  )
}

export function PillGroup({ label, options, value, onChange, labelFor = cap }) {
  return (
    <div className="pill-group" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o}
          type="button"
          role="radio"
          aria-checked={value === o}
          className={`pill ${value === o ? 'is-active' : ''}`}
          onClick={() => onChange(o)}
        >
          {labelFor(o)}
        </button>
      ))}
    </div>
  )
}

export function Slider({ label, value, min, max, step, onChange, format = (v) => v }) {
  return (
    <label className="slider">
      <span className="slider-top">
        <span>{label}</span>
        <span className="muted">{format(value)}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} />
    </label>
  )
}
