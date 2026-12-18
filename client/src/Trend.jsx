import { AreaChart, Area, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChevronRight } from 'lucide-react'
import { formatDate } from './ReadingForm'

function dailyAverages(report) {
  const days = []
  const date = new Date(report.start)
  while (date <= new Date(report.end)) {
    const day = date.toISOString().slice(0, 10)
    const rows = report.readings.filter(row => row.date === day)
    const total = rows.reduce((sum, row) => sum + row.value, 0)
    days.push({
      date: day, count: rows.length,
      average: rows.length ? Math.round(total * 10 / rows.length) / 10 : null
    })
    date.setUTCDate(date.getUTCDate() + 1)
  }
  return days
}

function Breakdown({ days, openDay }) {
  return <section className="card panel breakdown">
    <h2>Daily breakdown</h2>
    <div className="day-row"><span>Date</span><span>Readings</span><span>Avg. mg/dl</span></div>
    <div className="days">
      {days.filter(day => day.count).reverse().map(day =>
        <button key={day.date} className="day-row" onClick={() => openDay(day.date)}>
          <span>{formatDate(day.date)}</span>
          <span>{day.count}</span>
          <b>{day.average.toFixed(1)}</b>
          <ChevronRight />
        </button>)}
    </div>
  </section>
}

export default function Trend({ report, openDay }) {
  const days = dailyAverages(report)
  const month = new Date(report.start).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })
  const label = date => Number(date.slice(-2)) + ' ' + month

  return <>
    <section className="card panel trend">
      <div className="row">
        <h2>Glucose trend</h2>
        <span className="legend">Daily average</span>
      </div>
      <p>{label(report.start)} – {label(report.end)} · mg/dl</p>
      {report.count === 0 ? <p>No readings for this period yet. Try another date or add a reading.</p> :
        <div className="plot">
          <ResponsiveContainer height="100%" width="100%">
            <AreaChart data={days} margin={{ left: 0, right: 15, top: 10, bottom: 0 }}>
              <defs>
                <linearGradient id="shade" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#8365f5" stopOpacity={0.28} />
                  <stop offset="100%" stopColor="#8365f5" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="4 4" stroke="#e6e4ef" vertical={false} />
              <XAxis dataKey="date" tickFormatter={label} tickLine={false} axisLine={false}
                minTickGap={28} tickMargin={12} height={38} interval="preserveStartEnd" />
              <YAxis width={39} tickMargin={8} axisLine={false} tickLine={false}
                domain={['dataMin - 5', 'dataMax + 5']} allowDecimals={false} />
              <Tooltip labelFormatter={formatDate} formatter={value => [value.toFixed(1) + ' mg/dl', 'Average']}
                contentStyle={{ borderRadius: 10, fontSize: 14 }} />
              <Area type="monotone" dataKey="average" stroke="#7155e7" strokeWidth={2.6}
                dot={{ r: 3.5, fill: 'white', strokeWidth: 2 }} fill="url(#shade)" isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>}
    </section>
    {openDay && report.count > 0 && <Breakdown days={days} openDay={openDay} />}
  </>
}
