import { sqliteTable, integer, text, index, primaryKey, uniqueIndex } from 'drizzle-orm/sqlite-core'

export const bookings = sqliteTable(
  'bookings',
  {
    id: text('id').primaryKey(),
    owner: text('owner').notNull(),
    site: text('site').notNull(),
    kind: text('kind').notNull(),
    bay: text('bay').notNull(),
    plate: text('plate').notNull(),
    start: integer('start_at').notNull(),
    end: integer('end_at').notNull(),
    status: text('status').notNull(),
    created: integer('created').notNull(),
  },
  (t) => [
    index('booking_history').on(t.owner, t.created),
    index('my_active').on(t.owner, t.status, t.end),
  ],
)

// Each active stay claims 2 or 4 half-hour cells. A transaction must own all of them.
export const slots = sqliteTable(
  'slots',
  {
    site: text('site').notNull(),
    bay: text('bay').notNull(),
    stamp: integer('stamp').notNull(),
    owner: text('owner').notNull(),
    plate: text('plate').notNull(),
    booking: text('booking')
      .notNull()
      .references(() => bookings.id),
  },
  (t) => [
    primaryKey({ columns: [t.site, t.bay, t.stamp] }),
    uniqueIndex('one_vehicle_at_a_time').on(t.owner, t.plate, t.stamp),
    index('find_slots').on(t.site, t.stamp),
    index('release_slots').on(t.booking),
  ],
)
