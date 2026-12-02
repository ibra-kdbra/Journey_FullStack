import { beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { Database } from 'bun:sqlite'
import { CalendarEventChanges } from '@/models/event'
import { SqlEventService } from '@/services/event-service'

// The service logs every query; keep test output readable.
spyOn(console, 'log').mockImplementation((() => {}) as any)

function makeService() {
  const db = new Database(':memory:')
  db.query(
    `CREATE TABLE events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      startDay TEXT NOT NULL,
      startHour INTEGER NOT NULL,
      startMinute INTEGER NOT NULL,
      duration INTEGER NOT NULL,
      allDay INTEGER NOT NULL DEFAULT 0,
      color TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );`
  ).run()
  return new SqlEventService(db)
}

function changes(overrides: Partial<CalendarEventChanges> = {}) {
  return {
    name: 'Standup',
    startDay: new Date(2025, 2, 9),
    startHour: 9,
    startMinute: 30,
    duration: 45,
    allDay: false,
    color: 'blue',
    ...overrides,
  } satisfies CalendarEventChanges
}

describe('SqlEventService (in-memory sqlite)', () => {
  let service: SqlEventService
  beforeEach(() => {
    service = makeService()
  })

  test('create returns the event with an id and findById reads it back', async () => {
    const created = await service.create(changes())
    expect(created.id).toBe(1)

    const found = await service.findById(created.id)
    expect(found).not.toBeNull()
    expect(found!.name).toBe('Standup')
    expect(found!.startDay.getFullYear()).toBe(2025)
    expect(found!.startDay.getMonth()).toBe(2)
    expect(found!.startDay.getDate()).toBe(9)
    expect(found!.startHour).toBe(9)
    expect(found!.startMinute).toBe(30)
    expect(found!.duration).toBe(45)
    expect(found!.allDay).toBe(false)
    expect(found!.color).toBe('blue')
    expect(found!.createdAt).toBeInstanceOf(Date)
  })

  test('findById returns null for a missing id', async () => {
    expect(await service.findById(999)).toBeNull()
  })

  test('allDay round-trips as a boolean', async () => {
    const created = await service.create(changes({ allDay: true }))
    expect((await service.findById(created.id))!.allDay).toBe(true)
  })

  test('findBetween includes both boundary days and excludes others', async () => {
    await service.create(
      changes({ name: 'before', startDay: new Date(2025, 2, 1) })
    )
    await service.create(
      changes({ name: 'first', startDay: new Date(2025, 2, 2) })
    )
    await service.create(
      changes({ name: 'last', startDay: new Date(2025, 2, 8) })
    )
    await service.create(
      changes({ name: 'after', startDay: new Date(2025, 2, 9) })
    )

    const found = await service.findBetween(
      new Date(2025, 2, 2),
      new Date(2025, 2, 8)
    )
    expect(found.map((e) => e.name).sort()).toEqual(['first', 'last'])
  })

  test('update changes the row and reports whether it existed', async () => {
    const created = await service.create(changes())
    const ok = await service.update(
      created.id,
      changes({ name: 'Renamed', color: 'red', startHour: 14, allDay: true })
    )
    expect(ok).toBe(true)

    const found = await service.findById(created.id)
    expect(found!.name).toBe('Renamed')
    expect(found!.color).toBe('red')
    expect(found!.startHour).toBe(14)
    expect(found!.allDay).toBe(true)

    expect(await service.update(999, changes())).toBe(false)
  })

  test('delete removes the row and reports whether it existed', async () => {
    const created = await service.create(changes())
    expect(await service.delete(created.id)).toBe(true)
    expect(await service.findById(created.id)).toBeNull()
    expect(await service.delete(created.id)).toBe(false)
  })

  test('names are bound as parameters, not interpolated into SQL', async () => {
    const nasty = `x'); DROP TABLE events;--`
    const created = await service.create(changes({ name: nasty }))
    expect((await service.findById(created.id))!.name).toBe(nasty)
  })
})
