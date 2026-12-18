import { useEffect, useRef, useState } from 'react'
import { Coffee, Moon, Sun, Sunrise, X } from 'lucide-react'
import { slots, today, readingError } from '../../shared'
import { api } from './api'

export function SlotIcon({ slot }) {
  const Icon = { fasting: Sunrise, breakfast: Coffee, lunch: Sun, dinner: Moon }[slot]
  return <span className={'slot-icon ' + slot}><Icon /></span>
}

export function formatDate(day) {
  return new Date(day).toLocaleDateString('en-GB', {
    timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric'
  })
}

export function ReadingForm({ reading, onClose, onSaved }) {
  const [slot, setSlot] = useState(reading.slot)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { id } = reading

  async function submit(event) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    data.slot = slot
    const message = readingError(data)
    if (message) return setError(message)

    setBusy(true)
    try {
      const saved = await api(id ? '/readings/' + id : '/readings', id ? 'PUT' : 'POST', data)
      onSaved(saved)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return <form noValidate onSubmit={submit}>
    <label>Date
      <input type="date" name="date" defaultValue={reading.date} max={today()} required />
    </label>
    <fieldset>
      <legend>Time slot</legend>
      <div className="slot-options">
        {Object.entries(slots).map(([key, label]) =>
          <button type="button" key={key} aria-pressed={key === slot} onClick={() => setSlot(key)}>
            <SlotIcon slot={key} />{label}
          </button>)}
      </div>
    </fieldset>
    <label>Blood glucose
      <span className="input-wrap">
        <input name="value" inputMode="numeric" defaultValue={reading.value}
          placeholder="Enter a value" required autoFocus />
        <small>mg/dl</small>
      </span>
    </label>
    {error && <div className="error" role="alert">{error}</div>}
    <div className="actions">
      <button type="button" className="secondary" disabled={busy} onClick={onClose}>Cancel</button>
      <button className="primary" disabled={busy}>{id ? 'Save changes' : 'Save reading'}</button>
    </div>
  </form>
}

function ConfirmDelete({ reading, onClose, onSaved }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function remove() {
    setBusy(true)
    try {
      await api('/readings/' + reading.id, 'DELETE')
      onSaved()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }
  return <>
    <p>Remove the {slots[reading.slot]} reading of <b>{reading.value} mg/dl</b> from {formatDate(reading.date)}?</p>
    {error && <div role="alert" className="error">{error}</div>}
    <div className="actions">
      <button className="secondary" onClick={onClose} disabled={busy}>Cancel</button>
      <button className="danger" disabled={busy} onClick={remove}>Delete reading</button>
    </div>
  </>
}

export default function ReadingDialog(props) {
  const dialog = useRef(null)
  useEffect(() => { dialog.current.showModal() }, [])
  const title = props.reading.remove ? 'Delete reading?' : props.reading.id ? 'Edit reading' : 'Add reading'
  return <dialog ref={dialog} onCancel={props.onClose} aria-labelledby="dialog-title">
    <div className="row">
      <h2 id="dialog-title">{title}</h2>
      <button className="icon" onClick={props.onClose} aria-label="Close"><X /></button>
    </div>
    {props.reading.remove ? <ConfirmDelete {...props} /> : <ReadingForm {...props} />}
  </dialog>
}
