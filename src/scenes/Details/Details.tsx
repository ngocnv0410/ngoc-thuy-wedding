import { useRef } from 'react'
import { ChibiStory } from '../../components/chibi/ChibiStory'
import { Button } from '../../components/Button'
import { ResponsivePicture } from '../../components/ResponsivePicture'
import { Stationery } from '../../components/decor/Stationery'
import { Divider } from '../../components/Ornament'
import { SceneHeading, SceneShell } from '../../components/SceneShell'
import type { FramedPhoto, Person, WeddingContent, WeddingDay, WeddingEvent } from '../../content/types'
import { buildIcs, googleCalendarUrl, type CalendarEntry } from '../../lib/calendar'
import { orderedCouple, primaryDay, solarParts, weekday, dottedDate, lunarText } from '../../lib/format'
import styles from './Details.module.css'
import { loadMotion, prefersMotion, useSceneMotion } from '../../motion/useMotion'
import { MonthCalendar } from './MonthCalendar'
import { Countdown } from '../Countdown/Countdown'

/**
 * Scene 2 — Thông tin lễ cưới, bố cục như tờ thiệp in (mẫu tham khảo): đối xứng, nhiều khoảng
 * trắng, nền loang cẩm thạch một bên, hoa baby khô ở góc, tên lễ viết tay nhũ vàng.
 */
export function Details({ content }: { content: WeddingContent }) {
  const ref = useRef<HTMLElement>(null)
  useSceneMotion(ref, 'details')
  const { couple, events, locations } = content
  const [first, second] = orderedCouple(couple)
  const days = [...content.days].sort((a, b) => a.solar.localeCompare(b.solar))
  const main = primaryDay(days)

  const entries: CalendarEntry[] = events.flatMap((event) => {
    const day = days.find((item) => item.id === event.dayId)
    if (!day) return []
    return [{ event, day, location: locations.find((location) => location.id === event.locationId) }]
  })
  const mainEntry = entries.find((entry) => entry.day.id === main.id)
  const portraits = content.gallery.flatMap((group) => group.items.flatMap((item) =>
    item.role === 'hero-portrait' || item.role === 'pair' ? [{ ...item, sample: group.sample }] : [],
  ))
  const realPortraits = portraits.filter((item) => !item.sample)
  const editorialPhotos = realPortraits.length ? realPortraits : portraits

  return (
    <SceneShell ref={ref} id="thong-tin" light="noon" labelledBy="details-title" className={styles.scene}>
      <Stationery
        seed={8}
      />

      <SceneHeading id="details-title" photo={content.headingPhotos?.['thong-tin']}
        photoAccent={<ChibiStory kind="calendar" label={String(Number(main.solar.slice(8)))} />}>
        Thông tin hôn lễ
      </SceneHeading>

      <div className={styles.families} data-anim="families">
        <Family label={first === couple.groom ? 'Nhà trai' : 'Nhà gái'} person={first} />
        <span className={styles.familyRule} aria-hidden="true" data-anim="family-rule" />
        <Family label={second === couple.groom ? 'Nhà trai' : 'Nhà gái'} person={second} />
      </div>

      <div className={styles.announce} data-anim="announce">
        <p className={styles.announceLead}>Lễ thành hôn của con chúng tôi</p>
        <p className={styles.fullNames}>
          <span>{first.fullName}</span>
          <span className={styles.amp} aria-label="và">
            &amp;
          </span>
          <span>{second.fullName}</span>
        </p>
        {content.invitation && <p className={styles.invitation}>{content.invitation}</p>}
      </div>

      <Divider className={styles.divider} />

      <div className={styles.editorialHeading}>
        <p className={styles.eyebrow}>Our special days</p>
        <h3>Lịch trình hôn lễ</h3>
      </div>
      <ol className={styles.days} data-count={days.length}>
        {days.map((day, index) => (
          <DayBlock
            key={day.id}
            day={day}
            index={index}
            portrait={content.ceremonyPhotos?.[day.id] ?? editorialPhotos[index % Math.max(1, editorialPhotos.length)]}
            events={events.filter((event) => event.dayId === day.id)}
            locationName={(id) => locations.find((location) => location.id === id)?.name}
          />
        ))}
      </ol>
      <p className={styles.editorialSignoff}>Two days, one forever.</p>

      <div className={styles.schedule}>
        <Countdown content={content} />

        <div id="lich-cuoi" className={styles.calendarStage} data-anim="calendar-stage">
          <details className={styles.calendarDisclosure} onToggle={() => {
            if (prefersMotion()) loadMotion().then((runtime) => runtime.refreshLayout()).catch(() => {})
          }}>
            <summary>Xem lịch tháng <span aria-hidden="true">⌄</span></summary>
            <MonthCalendar days={days} primaryId={main.id} />
          </details>

          {entries.length > 0 && (
            <div className={styles.actions}>
              <Button variant="primary" className={styles.calendarDownload} onClick={() => downloadIcs(entries)} icon={<CalendarIcon />}>
                Thêm vào lịch
              </Button>
              {mainEntry && (
                <Button variant="ghost" href={googleCalendarUrl(mainEntry)} target="_blank" rel="noopener">
                  Google Calendar
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </SceneShell>
  )
}

function Family({ label, person }: { label: string; person: Person }) {
  if (!person.father && !person.mother) return null
  return (
    <div className={styles.family} data-anim="family">
      <p className={styles.familyLabel}>{label}</p>
      {person.father && <p className={styles.parent}>Ông {person.father}</p>}
      {person.mother && <p className={styles.parent}>Bà {person.mother}</p>}
    </div>
  )
}

interface DayBlockProps {
  day: WeddingDay
  index: number
  portrait?: FramedPhoto & { sample?: boolean }
  events: WeddingEvent[]
  locationName: (id?: string) => string | undefined
}

function DayBlock({ day, index, portrait, events, locationName }: DayBlockProps) {
  const { day: date, month, year } = solarParts(day.solar)
  const side = events.find((event) => event.side && event.side !== 'both')?.side
  const detailed = events.filter((event) => event.time || event.locationId || event.note || event.title !== day.title)

  return (
    <li className={styles.day} data-reverse={index % 2 === 1} data-photo={Boolean(portrait)} data-anim="day">
      {portrait && (
        <figure className={styles.editorialPhoto} data-anim="ceremony-photo">
          <ResponsivePicture image={portrait.image} alt={portrait.alt} style={{ objectPosition: portrait.focus }}
            sizes="(min-width: 900px) 390px, (min-width: 600px) 40vw, 44vw" className={styles.portrait} />
          {portrait.sample && <figcaption className={styles.photoCaption}>Ảnh minh họa</figcaption>}
        </figure>
      )}
      <div className={styles.editorialCopy} data-anim="ceremony-copy">
        <p className={styles.eyebrow}>{String(index + 1).padStart(2, '0')}{side && (side === 'bride' ? ' / Nhà gái' : ' / Nhà trai')}</p>
        <h4 className={styles.dayTitle} data-anim="day-title">{day.title}</h4>
        <div className={styles.editorialDate} data-anim="date-block">
          <time dateTime={day.solar} aria-label={dottedDate(day.solar)}>
            <span className={styles.dateNumber}>{String(date).padStart(2, '0')}</span>
            <span className={styles.dateMonth}>{String(month).padStart(2, '0')} / {year}</span>
          </time>
          <p className={styles.weekday}>{weekday(day.solar)}</p>
          <p className={styles.lunar}>{lunarText(day.lunar)}</p>
        </div>
        {detailed.length > 0 && (
          <ul className={styles.events}>
            {detailed.map((event) => (
              <li key={event.id} className={styles.event} data-anim="event">
                {event.time && <span>{event.time}{event.endTime && ` – ${event.endTime}`}</span>}
                {event.sampleTime && <span className="sample-note">Giờ minh họa — sẽ cập nhật</span>}
                {event.title !== day.title && <span>{event.title}</span>}
                {event.locationId && <a className={styles.where} href={`#location-${event.locationId}`}
                  aria-label={`Địa điểm tổ chức: ${locationName(event.locationId) ?? day.title}`}>Địa điểm tổ chức <span aria-hidden="true">↗</span></a>}
                {event.note && <span className={styles.note}>{event.note}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  )
}

function downloadIcs(entries: CalendarEntry[]) {
  const blob = new Blob([buildIcs(entries)], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'thiep-cuoi.ics'
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4">
      <rect x="3.5" y="5" width="17" height="15" rx="1" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </svg>
  )
}
