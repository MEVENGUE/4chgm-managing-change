'use client'

import { useTranslation } from '@/i18n/I18nProvider'

import Link from 'next/link'
import { useId, useMemo, useState } from 'react'
import { ArrowUpRight, CalendarDays, ChartNoAxesCombined, Table2 } from 'lucide-react'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { buildSchedule } from '@/lib/portfolioDerived'
import type { Initiative } from '@/types/projects'
import { useChartColors } from './useChartColors'



function monthIndex(day: number) {
  const date = new Date(day * 86_400_000)
  return date.getUTCFullYear() * 12 + date.getUTCMonth()
}

function monthDate(index: number) {
  const date = new Date(0)
  date.setUTCFullYear(Math.floor(index / 12), index % 12, 1)
  return date
}

// Use the calendar dates on the initiatives. A due date never counts as a completion.
function groupEvents(items: Initiative[], locale: string) {
  const monthLabel = new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit', timeZone: 'UTC' })
  const monthLong = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' })
  const { scheduled, first, last, undated } = buildSchedule(items)
  const start = monthIndex(first)
  const end = monthIndex(last)
  const length = end - start + 1
  const step = length <= 16 ? 1 : length <= 48 ? 3 : length <= 96 ? 6 : Math.ceil(length / 192) * 12
  const data = Array.from({ length: scheduled.length ? Math.ceil(length / step) : 0 }, (_, i) => {
    const from = monthDate(start + i * step)
    const to = monthDate(Math.min(end, start + (i + 1) * step - 1))
    return {
      label: monthLabel.format(from).replace('.', ''),
      period: monthLong.format(from) + (to > from ? ' – ' + monthLong.format(to) : ''),
      starts: 0,
      due: 0,
    }
  })
  for (const dates of scheduled) {
    data[Math.floor((monthIndex(dates.start) - start) / step)].starts++
    data[Math.floor((monthIndex(dates.end) - start) / step)].due++
  }
  let starts = 0
  let due = 0
  const cumulative = data.map((item) => {
    starts += item.starts
    due += item.due
    return { ...item, starts, due }
  })
  return { data, cumulative, step, undated: undated.length }
}

export default function PortfolioSchedule({ initiatives }: { initiatives: Initiative[] }) {
  const { copy, locale } = useTranslation()
  const colors = useChartColors()
  const id = useId().replace(/:/g, '')
  const { data, cumulative, step, undated } = useMemo(() => groupEvents(initiatives, locale), [initiatives, locale])
  const [total, setTotal] = useState(true)
  const [table, setTable] = useState(false)
  const points = total ? cumulative : data
  const series = [
    { key: 'starts', label: copy('Débuts prévus'), color: colors.primary },
    { key: 'due', label: copy('Échéances'), color: colors.success },
  ] as const
  const lines = total && points.length > 1
  const Chart = lines ? AreaChart : BarChart

  return (
    <section className="pf-card pf-schedule">
      <div className="pf-card-head">
        <h2 className="pf-title">{copy('Calendrier des initiatives')}</h2>
        {!!data.length && <div className="pf-tabs" role="group" aria-label={copy('Mode de calcul')}>
          <button aria-pressed={total} onClick={() => setTotal(true)}>{copy('Cumul')}</button>
          <button aria-pressed={!total} onClick={() => setTotal(false)}>
            {step === 1 ? copy('Par mois') : step === 3 ? copy('Par trimestre') : step === 6 ? copy('Par semestre') : copy('Par période')}
          </button>
        </div>}
      </div>
      {data.length ? (
        <>
          <div className="my-4 flex flex-wrap items-center gap-x-5 gap-y-2">
            {series.map((item) => (
              <span className="pf-note flex items-center gap-2" key={item.key}>
                <span className="pf-dot" style={{ background: item.color }} />{item.label}
              </span>
            ))}
            <button type="button" onClick={() => setTable(!table)} className="pf-link ml-auto">
              {table ? <ChartNoAxesCombined size={15} aria-hidden /> : <Table2 size={15} aria-hidden />}
              {table ? copy('Graphique') : copy('Tableau')}
            </button>
          </div>
          <div className="pf-plot">
            {table ? (
              <div className="h-full overflow-auto">
                <table className="pf-table">
                  <caption className="sr-only">{copy('Calendrier des initiatives')} {total ? copy('cumulé') : copy('par période')}</caption>
                  <thead><tr>
                    <th scope="col">{copy('Période')}</th>
                    {series.map((item) => <th scope="col" key={item.key}>{item.label}</th>)}
                  </tr></thead>
                  <tbody>
                    {points.map((point) => (
                      <tr key={point.period}>
                        <th scope="row">{point.period}</th>
                        <td>{point.starts}</td>
                        <td>{point.due}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <Chart data={points} margin={{ left: 0, top: 10, bottom: 0, right: 12 }} accessibilityLayer>
                  <defs>
                    {series.map((item) => (
                      <linearGradient key={item.key} id={id + item.key} x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0%" stopColor={item.color} stopOpacity={0.19} />
                        <stop offset="100%" stopColor={item.color} stopOpacity={0.01} />
                      </linearGradient>
                    ))}
                  </defs>
                  <CartesianGrid vertical={false} stroke={colors.grid} strokeDasharray="4 4" />
                  <XAxis dataKey="label" axisLine={false} tickLine={false} tickMargin={10}
                    minTickGap={15} tick={{ fontSize: 11, fill: colors.text }} interval="preserveStartEnd" />
                  <YAxis width={34} axisLine={false} tickLine={false} tickMargin={9}
                    tick={{ fontSize: 11, fill: colors.text }} allowDecimals={false} />
                  <Tooltip cursor={lines ? { stroke: colors.axis, strokeDasharray: '4 3' } : { fill: colors.grid }}
                    isAnimationActive={false} content={({ active, payload }) => {
                      const point = payload?.[0]?.payload
                      if (!active || !point) return null
                      return (
                        <div className="pf-chart-tip">
                          <strong>{point.period}</strong>
                          {series.map((item) => (
                            <span className="mt-1 flex items-center gap-2" key={item.key}>
                              <span className="pf-dot" style={{ background: item.color }} />
                              {item.label}<b className="ml-auto">{point[item.key]}</b>
                            </span>
                          ))}
                        </div>
                      )
                    }} />
                  {series.map(({ key, label, color }) => lines ? (
                    <Area key={key} type="monotone" dataKey={key} name={label}
                      fill={`url(#${id + key})`} stroke={color} strokeWidth={2.5} isAnimationActive={false}
                      dot={points.length <= 8 ? { r: 3, strokeWidth: 2, fill: 'var(--bg-surface)' } : false}
                      activeDot={{ r: 5, stroke: 'var(--bg-surface)', strokeWidth: 2 }} />
                  ) : (
                    <Bar key={key} dataKey={key} name={label} fill={color}
                      radius={[4, 4, 0, 0]} maxBarSize={32} isAnimationActive={false} />
                  ))}
                </Chart>
              </ResponsiveContainer>
            )}
          </div>
        </>
      ) : (
        <div className="pf-empty">
          <CalendarDays size={26} aria-hidden />
          {copy('Ajoutez des dates de début et d’échéance pour afficher le calendrier.')}
        </div>
      )}
      <div className="pf-chart-footer">
        <span className="pf-note">{undated ? undated + ' ' + copy('sans dates valides') : copy('Dates planifiées')}</span>
        <Link className="pf-link" href="/dashboard/roadmap">{copy('Feuille de route')} <ArrowUpRight size={14} aria-hidden /></Link>
      </div>
    </section>
  )
}
