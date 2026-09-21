import { describe, expect, test } from 'vitest'
import {
  buildIcs,
  classifyLocation,
  formatEventRangeLong,
  formatEventRangeShort,
  googleCalendarUrl,
  locationDisplayName,
  shortTime,
  timeZoneCity,
  utcToZonedParts,
  zonedTimeToUtc,
} from '../event-details'

const LAGOS = 'Africa/Lagos' // UTC+1, no daylight saving

describe('classifyLocation', () => {
  test('recognises Zoom links, including company subdomains', () => {
    expect(classifyLocation('https://us02web.zoom.us/j/123')?.kind).toBe('zoom')
    expect(classifyLocation('https://zoom.us/j/9')?.kind).toBe('zoom')
  })

  test('recognises Google Meet links', () => {
    expect(classifyLocation('https://meet.google.com/abc-defg-hij')?.kind).toBe('meet')
  })

  test('treats other web links as a plain link', () => {
    expect(classifyLocation('https://youtube.com/live/x')).toMatchObject({ kind: 'link', href: 'https://youtube.com/live/x' })
  })

  test('does not trust look-alike hosts', () => {
    expect(classifyLocation('https://zoom.us.evil.com/j/1')?.kind).toBe('link')
  })

  test('turns plain text into an address that opens in Google Maps', () => {
    const loc = classifyLocation('12 Admiralty Way, Lekki')
    expect(loc?.kind).toBe('address')
    expect(loc?.href).toBe('https://www.google.com/maps/search/?api=1&query=12%20Admiralty%20Way%2C%20Lekki')
  })

  test('never produces a javascript: link', () => {
    const loc = classifyLocation('javascript:alert(1)')
    expect(loc?.kind).toBe('address')
    expect(loc?.href.startsWith('https://www.google.com/maps/')).toBe(true)
  })

  test('list cards name the service or site', () => {
    expect(locationDisplayName(classifyLocation('https://meet.google.com/x')!)).toBe('Google Meet')
    expect(locationDisplayName(classifyLocation('https://www.youtube.com/live/x')!)).toBe('youtube.com')
  })

  test('returns null for an empty location', () => {
    expect(classifyLocation('  ')).toBeNull()
    expect(classifyLocation(null)).toBeNull()
  })
})

describe('time labels', () => {
  const start = new Date('2026-09-22T23:00:00Z') // Wed 23 Sep, 12am in Lagos
  const end = new Date('2026-09-23T00:00:00Z')

  test('shortTime drops :00 and keeps minutes otherwise', () => {
    expect(shortTime(start, LAGOS)).toBe('12am')
    expect(shortTime(new Date('2026-09-23T21:30:00Z'), LAGOS)).toBe('10:30pm')
  })

  test('long range matches the Skool popup, in the viewer timezone', () => {
    expect(formatEventRangeLong(start, end, LAGOS)).toBe('Wednesday, September 23rd @ 12am - 1am')
    // The same instant is still Tuesday in New York.
    expect(formatEventRangeLong(start, end, 'America/New_York')).toBe('Tuesday, September 22nd @ 7pm - 8pm')
  })

  test('short range for list cards, defaulting to one hour without an end', () => {
    expect(formatEventRangeShort(start, null, LAGOS)).toBe('Wed, Sep 23 @ 12am - 1am')
  })

  test('ignores a stored end time that is before the start', () => {
    const badEnd = new Date('2026-09-22T22:00:00Z')
    expect(formatEventRangeShort(start, badEnd, LAGOS)).toBe('Wed, Sep 23 @ 12am - 1am')
  })

  test('shows the end date when an event runs into the next day', () => {
    const late = new Date('2026-09-21T08:57:00Z') // 9:57am Lagos
    const nextMorning = new Date('2026-09-22T07:57:00Z') // 8:57am the next day
    expect(formatEventRangeLong(late, nextMorning, LAGOS)).toBe('Monday, September 21st @ 9:57am - Sep 22, 8:57am')
  })

  test('an event ending at midnight stays on one day', () => {
    const eleven = new Date('2026-09-23T22:00:00Z') // 11pm Lagos
    const midnight = new Date('2026-09-23T23:00:00Z')
    expect(formatEventRangeShort(eleven, midnight, LAGOS)).toBe('Wed, Sep 23 @ 11pm - 12am')
  })

  test('uses 11th/12th/13th, not 11st', () => {
    const d = new Date('2026-09-11T12:00:00Z')
    expect(formatEventRangeLong(d, null, LAGOS)).toContain('September 11th')
  })

  test('timeZoneCity gives a readable city name', () => {
    expect(timeZoneCity('America/New_York')).toBe('New York')
    expect(timeZoneCity(LAGOS)).toBe('Lagos')
  })
})

describe('zonedTimeToUtc', () => {
  test('converts a Lagos wall time to UTC', () => {
    expect(zonedTimeToUtc('2026-09-23', '20:00', LAGOS).toISOString()).toBe('2026-09-23T19:00:00.000Z')
  })

  test('handles daylight saving (New York is UTC-4 in summer, UTC-5 in winter)', () => {
    expect(zonedTimeToUtc('2026-07-01', '09:00', 'America/New_York').toISOString()).toBe('2026-07-01T13:00:00.000Z')
    expect(zonedTimeToUtc('2026-12-01', '09:00', 'America/New_York').toISOString()).toBe('2026-12-01T14:00:00.000Z')
  })

  test('round-trips with utcToZonedParts', () => {
    const instant = zonedTimeToUtc('2026-11-03', '07:45', 'Europe/London')
    expect(utcToZonedParts(instant, 'Europe/London')).toEqual({ day: '2026-11-03', time: '07:45' })
  })
})

describe('add to calendar', () => {
  const ev = {
    id: 'ev-1',
    title: 'Q&A, live',
    description: 'Bring questions; all welcome',
    location: 'https://meet.google.com/abc',
    start: new Date('2026-09-22T23:00:00Z'),
    end: null,
    url: 'https://www.flagskool.com/flag-skool/calendar?event=ev-1',
  }

  test('Google Calendar link carries title and UTC times', () => {
    const url = new URL(googleCalendarUrl(ev))
    expect(url.searchParams.get('text')).toBe('Q&A, live')
    expect(url.searchParams.get('dates')).toBe('20260922T230000Z/20260923T000000Z')
  })

  test('.ics escapes commas and semicolons and includes the event link', () => {
    const ics = buildIcs(ev, new Date('2026-09-21T00:00:00Z'))
    expect(ics).toContain('SUMMARY:Q&A\\, live')
    expect(ics).toContain('DESCRIPTION:Bring questions\\; all welcome')
    expect(ics).toContain('DTSTART:20260922T230000Z')
    expect(ics).toContain('DTEND:20260923T000000Z')
    expect(ics).toContain('UID:ev-1@flagskool.com')
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
  })
})
