import { lazy, Suspense, useEffect, useState } from 'react'
import {
  Activity, ArrowDownRight, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight,
  ClipboardList, History, LayoutDashboard, LogOut, Pencil, Plus, Trash2
} from 'lucide-react'
import { slots, today, dateError } from '../../shared'
import { api } from './api'
import ReadingDialog, { formatDate, SlotIcon } from './ReadingForm'

const Trend = lazy(() => import('./Trend'))
const periods = { daily: 'Daily', mtd: 'Month to date', monthly: 'Previous month' }

function DatePicker({ date, onChange }) {
  function move(offset) {
    const day = new Date(date)
    day.setUTCDate(day.getUTCDate() + offset)
    onChange(day.toISOString().slice(0, 10))
  }

  return <div className="picker">
    <button className="icon" aria-label="Previous day" onClick={() => move(-1)}><ChevronLeft /></button>
    <label>
      <CalendarDays />{formatDate(date)}
      <input aria-label="Report date" type="date" value={date} max={today()}
        onChange={event => { if (!dateError(event.target.value)) onChange(event.target.value) }} />
    </label>
    <button className="icon" aria-label="Next day" disabled={date >= today()} onClick={() => move(1)}>
      <ChevronRight />
    </button>
  </div>
}

function Summary({ report, daily }) {
  const cards = [
    ['Average', Activity, 'purple', report.average?.toFixed(1)],
    ['Highest', ArrowUpRight, 'coral', report.highest],
    ['Lowest', ArrowDownRight, 'blue', report.lowest],
    ['Readings', ClipboardList, 'green', report.count]
  ]
  return <div className="summary">
    {cards.map(([label, Icon, color, value]) =>
      <div className="card metric" key={label}>
        <div className="metric-label"><span className={color}><Icon /></span>{label}</div>
        <strong>{value ?? '—'}</strong>
        {label === 'Readings' ? daily && <small>/ 4</small> : <small>mg/dl</small>}
      </div>)}
  </div>
}

function ReadingActions({ reading, edit }) {
  const name = slots[reading.slot] + ' ' + formatDate(reading.date)
  return <div className="reading-actions">
    <button className="icon" aria-label={'Edit ' + name} onClick={() => edit(reading)}><Pencil /></button>
    <button className="icon delete" aria-label={'Delete ' + name}
      onClick={() => edit({ ...reading, remove: true })}><Trash2 /></button>
  </div>
}

function DailyLog({ readings, date, edit }) {
  return <section className="card panel">
    <div className="row">
      <h2>Daily readings</h2>
      <span className="badge">{readings.length} of 4 logged</span>
    </div>
    {!readings.length && <p>No readings yet. Choose a time slot to get started.</p>}
    {Object.keys(slots).map(slot => {
      const reading = readings.find(item => item.slot === slot)
      return <div className="reading" key={slot}>
        <span className="name"><SlotIcon slot={slot} />{slots[slot]}</span>
        {reading ? <>
          <b>{reading.value} <small>mg/dl</small></b>
          <ReadingActions reading={reading} edit={edit} />
        </> : <button className="link" onClick={() => edit({ date, slot })}><Plus />Add</button>}
      </div>
    })}
  </section>
}

function ReadingList({ readings, edit }) {
  return <section className="card panel list">
    {readings.length === 0 ? <p>No readings in this period. Try another date or add a reading.</p> :
      readings.map(item => <div className="reading" key={item.id}>
        <time>{formatDate(item.date)}</time>
        <span className="name"><SlotIcon slot={item.slot} />{slots[item.slot]}</span>
        <b>{item.value} <small>mg/dl</small></b>
        <ReadingActions reading={item} edit={edit} />
      </div>)}
  </section>
}

export default function Dashboard({ user, onLogout, children }) {
  const [history, setHistory] = useState(false)
  const [page, setPage] = useState(1)
  const [date, setDate] = useState(today)
  const [period, setPeriod] = useState('daily')
  const [data, setData] = useState(null)
  const [editing, setEditing] = useState(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const daily = period === 'daily'
  const [month, setMonth] = useState(null)

  useEffect(() => {
    let active = true
    setError('')
    setData(null)
    async function load() {
      if (history) {
        const result = await api(`/readings?page=${page}&limit=12`)
        if (active) setData(result)
        return
      }
      const path = `/reports?date=${date}&period=`
      const [report, trend] = await Promise.all([
        api(path + period),
        daily ? api(path + 'mtd') : null
      ])
      if (active) {
        setData(report)
        setMonth(trend || report)
      }
    }
    load().catch(err => {
      if (active) setError(err.message)
    })
    return () => { active = false }
  }, [history, page, date, period, revision, daily])

  function openDay(day) {
    setDate(day)
    setPeriod('daily')
  }

  function add() {
    const free = !history && daily && data
      ? Object.keys(slots).find(slot => !data.readings.some(row => row.slot === slot))
      : null
    setEditing({ date: history ? today() : date, slot: free || 'fasting' })
  }

  function saved(reading) {
    setEditing(null)
    if (history && reading && !editing.id) setPage(1)
    if (history && !reading && data.readings.length === 1 && page > 1) setPage(page - 1)
    if (reading && !history) openDay(reading.date)
    setRevision(revision + 1)
  }

  async function logout() {
    try {
      await api('/auth/logout', 'POST')
      onLogout()
    } catch (err) {
      setError(err.message)
    }
  }

  const initials = user.name.split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase()

  return <>
    <header><div className="container">
      {children}
      <nav>
        <button aria-pressed={!history} onClick={() => setHistory(false)}><LayoutDashboard />Overview</button>
        <button aria-pressed={history} onClick={() => setHistory(true)}><History />History</button>
      </nav>
      <div className="profile">
        <span className="avatar">{initials}</span><span className="user">{user.name}</span>
        <button className="icon" aria-label="Log out" title="Log out" onClick={logout}><LogOut /></button>
      </div>
    </div></header>
    <main className="container dashboard">
      <div className="row toolbar">
        <h1>{history ? 'Reading history' : 'Glucose overview'}</h1>
        {!history && <DatePicker date={date} onChange={setDate} />}
        <button className="primary" onClick={add}><Plus />Add reading</button>
      </div>
      {!history && <div className="row filters">
        <div className="periods">
          {Object.entries(periods).map(([key, label]) =>
            <button key={key} aria-pressed={period === key} onClick={() => setPeriod(key)}>{label}</button>)}
        </div>
        {data?.start && <span className="range">{daily
          ? new Date(date).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' }) + ', ' + formatDate(date)
          : formatDate(data.start) + ' – ' + formatDate(data.end)}</span>}
      </div>}
      {error && <div className="error" role="alert">{error}{' '}
        <button className="link" onClick={() => setRevision(revision + 1)}>Retry</button></div>}
      {!data && !error && <p role="status">Loading readings…</p>}
      {history && data?.page && <>
        <ReadingList readings={data.readings} edit={setEditing} />
        <div className="row pagination">
          <button className="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>
            <ChevronLeft />Previous
          </button>
          <span>Page {page}</span>
          <button className="secondary" disabled={!data.hasMore} onClick={() => setPage(page + 1)}>
            Next<ChevronRight />
          </button>
        </div>
      </>}
      {!history && data?.start && <>
        <Summary report={data} daily={daily} />
        <div className="details">
          {daily && <DailyLog readings={data.readings} date={date} edit={setEditing} />}
          <Suspense fallback={<p>Loading chart…</p>}>
            <Trend report={month} openDay={daily ? null : openDay} />
          </Suspense>
        </div>
      </>}
    </main>
    {editing && <ReadingDialog reading={editing} onClose={() => setEditing(null)} onSaved={saved} />}
  </>
}
