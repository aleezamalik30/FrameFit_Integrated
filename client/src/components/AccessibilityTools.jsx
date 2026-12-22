import { useEffect, useRef, useState } from 'react'
import Icon from './Icon.jsx'
import Switch from './Switch.jsx'
import { useAccessibility } from '../state/AccessibilityContext.jsx'

const THEMES = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'Auto' },
]

export default function AccessibilityTools() {
  const a = useAccessibility()
  const [open, setOpen] = useState(false)
  const wrap = useRef(null)
  const btn = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false)
        btn.current?.focus()
      }
    }
    const onClick = (e) => {
      if (wrap.current && !wrap.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClick)
    }
  }, [open])

  return (
    <div className="a11y" ref={wrap}>
      <button
        ref={btn}
        type="button"
        className="icon-btn"
        data-tip="Accessibility"
        aria-label="Accessibility"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="access" />
      </button>

      {open && (
        <div className="popover a11y-panel" role="dialog" aria-label="Accessibility preferences">
          <p className="popover-title">Accessibility</p>

          <fieldset className="segmented" aria-label="Colour theme">
            <legend className="field-label">Theme</legend>
            <div className="segmented-row">
              {THEMES.map((t) => (
                <label key={t.id} className={`seg ${a.theme === t.id ? 'is-active' : ''}`}>
                  <input
                    type="radio"
                    name="theme"
                    value={t.id}
                    checked={a.theme === t.id}
                    onChange={() => a.setPref('theme', t.id)}
                  />
                  {t.label}
                </label>
              ))}
            </div>
          </fieldset>

          <Switch label="Larger text" checked={a.largeText} onChange={(v) => a.setPref('largeText', v)} />
          <Switch label="High contrast" checked={a.highContrast} onChange={(v) => a.setPref('highContrast', v)} />
          <Switch
            label="Reduced motion"
            hint="Stops animations and the auto-spin"
            checked={a.reducedMotion}
            onChange={(v) => a.setPref('reducedMotion', v)}
          />
          <Switch
            label="Colour-blind friendly"
            hint="Safe accent colour, check marks on selections"
            checked={a.colorBlind}
            onChange={(v) => a.setPref('colorBlind', v)}
          />

          <button type="button" className="btn btn-ghost btn-sm a11y-reset" onClick={a.reset}>
            Reset preferences
          </button>
        </div>
      )}
    </div>
  )
}
