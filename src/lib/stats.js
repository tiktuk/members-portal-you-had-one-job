/**
 * Turns the portal's calendar bookings into the resource statistics model.
 *
 * Loaded by the content script and the unit tests, so it must stay
 * dependency-free and must not touch `chrome` or `document`. Timestamps are
 * epoch milliseconds in the browser's timezone, matching
 * `lib/overview.js::parseTimestamp`.
 */
(() => {
  "use strict";

  const DAY_MS = 24 * 60 * 60 * 1000;
  const HOUR_MS = 60 * 60 * 1000;

  /** Periods end today; the first two are counts, the last is calendar months. */
  const PERIODS = [
    { id: "4w", label: "4 weeks", days: 28 },
    { id: "3m", label: "3 months", months: 3 },
    { id: "12m", label: "12 months", months: 12 },
  ];

  const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  const LENGTH_BUCKETS = [
    { label: "Under 1 h", below: 1 },
    { label: "1–2 h", below: 2 },
    { label: "2–4 h", below: 4 },
    { label: "4–8 h", below: 8 },
    { label: "8 h+", below: Infinity },
  ];

  function pad(value, size = 2) {
    return String(value).padStart(size, "0");
  }

  function startOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  function dayKey(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function monthKey(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
  }

  function monthStart(key) {
    const [year, month] = String(key).split("-").map(Number);
    return new Date(year, month - 1, 1);
  }

  function nextMonthStart(key) {
    const start = monthStart(key);
    return new Date(start.getFullYear(), start.getMonth() + 1, 1);
  }

  function monthLabel(key) {
    return new Intl.DateTimeFormat("en-GB", { month: "short" }).format(monthStart(key));
  }

  /** Same day `months` earlier, clamped to the target month's last day. */
  function monthsAgo(now, months) {
    const day = now.getDate();
    const target = new Date(now.getFullYear(), now.getMonth() - months, 1);
    const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    target.setDate(Math.min(day, lastDay));
    return startOfDay(target);
  }

  function periodFor(id, now = new Date()) {
    const period = PERIODS.find((entry) => entry.id === id) || PERIODS[PERIODS.length - 1];
    const end = new Date(now.getTime());
    const start = period.months
      ? monthsAgo(end, period.months)
      : startOfDay(new Date(end.getFullYear(), end.getMonth(), end.getDate() - (period.days - 1)));
    return { ...period, start, end };
  }

  function periodLabel(id) {
    const period = PERIODS.find((entry) => entry.id === id) || PERIODS[PERIODS.length - 1];
    return period.label;
  }

  /** Every calendar month the period touches, inclusive. */
  function monthKeys(start, end) {
    const keys = [];
    let cursor = new Date(start.getFullYear(), start.getMonth(), 1);
    const last = new Date(end.getFullYear(), end.getMonth(), 1);
    while (cursor <= last) {
      keys.push(monthKey(cursor));
      cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
    }
    return keys;
  }

  /**
   * `parseTimestamp` is `lib/overview.js::parseTimestamp` (or a test stub).
   * Records keep only what the aggregates need; the heatmap also keeps the
   * booking's member (`coworkerId`/`coworkerName`), because a finished booking
   * is never in `/api/public/bookings/my` and has to be recognised in the feed
   * instead. The statistics cache stores tuples, not these records.
   *
   * A linked booking appears once per resource with the same `id`, and the
   * space-wide aggregates want it once, so the default dedupe is by id. The
   * single-resource heatmap passes `perResource` to keep the record for the
   * pinned resource even when the primary one came first.
   */
  function normalizeRecords(payload, parseTimestamp, options = {}) {
    const parse = typeof parseTimestamp === "function" ? parseTimestamp : defaultParse;
    const perResource = options.perResource === true;
    const seen = new Set();
    const records = [];

    for (const raw of Array.isArray(payload) ? payload : []) {
      if (!raw || raw.resourceId == null || raw.event === true) continue;
      const resourceId = String(raw.resourceId);
      if (!resourceId || resourceId === "0") continue;

      const start = parse(raw.start);
      const end = parse(raw.end);
      if (!start || !end || end.stamp <= start.stamp) continue;

      const id = String(raw.id ?? `${resourceId}-${start.stamp}`);
      const key = perResource ? `${id}|${resourceId}` : id;
      if (seen.has(key)) continue;
      seen.add(key);
      records.push({
        id,
        resourceId,
        start: start.stamp,
        end: end.stamp,
        linked: raw.isLinked === true,
        coworkerId: raw.coworkerId != null ? String(raw.coworkerId) : "",
        coworkerName: String(raw.coworkerFullName || "").trim(),
      });
    }

    return records;
  }

  function defaultParse(value) {
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? null : { stamp: date.getTime() };
  }

  function weekdayIndex(date) {
    return (date.getDay() + 6) % 7;
  }

  function bandForRate(rate, bands = [0.5, 1.5, 3]) {
    if (!(rate > 0)) return 0;
    if (rate <= bands[0]) return 1;
    if (rate <= bands[1]) return 2;
    if (rate <= bands[2]) return 3;
    return 4;
  }

  /**
   * Narrows a resource list to a menu scope. `scope.type` matches the type
   * slug and `scope.group` the raw GroupName, so a group-scoped screen uses
   * the same exact string the portal's filter does.
   */
  function filterResources(resources, scope) {
    const list = Array.isArray(resources) ? resources : [];
    if (!scope || (!scope.type && !scope.group)) return list;
    return list.filter((resource) => {
      if (!resource) return false;
      if (scope.type && resource.type !== scope.type) return false;
      if (scope.group && resource.group !== scope.group) return false;
      return true;
    });
  }

  /**
   * Builds the whole statistics model for a period. Bookings are clipped to
   * the period, split across local days and hours, and attributed only to
   * resources in `resources` (the published list).
   */
  function aggregate(records, resources, period, options = {}) {
    const bands = Array.isArray(options.bands) && options.bands.length === 3
      ? options.bands
      : [0.5, 1.5, 3];

    const start = period.start.getTime();
    const end = period.end.getTime();
    const periodDays = Math.max(1, Math.ceil((end - startOfDay(period.start).getTime()) / DAY_MS));

    const byId = new Map();
    for (const resource of resources || []) {
      const id = resource && resource.id != null ? String(resource.id) : "";
      if (!id) continue;
      byId.set(id, {
        id,
        name: String(resource.name || ""),
        group: String(resource.group || ""),
        type: String(resource.type || ""),
        bookings: 0,
        hours: 0,
        activeDays: new Set(),
      });
    }

    const days = new Map();
    const weekdayHours = new Array(7).fill(0);
    const weekdayCounts = new Array(7).fill(0);
    const hourHours = new Array(24).fill(0);
    const hourCounts = new Array(24).fill(0);
    const lengths = LENGTH_BUCKETS.map((bucket) => ({ label: bucket.label, count: 0 }));
    const seen = new Set();
    let bookings = 0;
    let hours = 0;

    for (const record of Array.isArray(records) ? records : []) {
      if (!record) continue;
      const id = record.id != null ? String(record.id) : `${record.resourceId}-${record.start}`;
      if (seen.has(id)) continue;
      seen.add(id);

      const resource = byId.get(String(record.resourceId));
      if (!resource) continue;

      const recordStart = Number(record.start);
      const recordEnd = Number(record.end);
      if (!Number.isFinite(recordStart) || !Number.isFinite(recordEnd)) continue;

      const from = Math.max(recordStart, start);
      const to = Math.min(recordEnd, end);
      if (to <= from) continue;

      bookings += 1;
      const duration = (to - from) / HOUR_MS;
      hours += duration;
      resource.bookings += 1;
      resource.hours += duration;

      const fullDuration = (recordEnd - recordStart) / HOUR_MS;
      for (let index = 0; index < LENGTH_BUCKETS.length; index += 1) {
        if (fullDuration < LENGTH_BUCKETS[index].below) {
          lengths[index].count += 1;
          break;
        }
      }

      let day = startOfDay(new Date(from));
      while (day.getTime() < to) {
        const next = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
        const dayFrom = Math.max(day.getTime(), from);
        const dayTo = Math.min(next.getTime(), to);
        if (dayTo > dayFrom) {
          const key = dayKey(day);
          const entry = days.get(key) || { key, count: 0, hours: 0 };
          entry.count += 1;
          entry.hours += (dayTo - dayFrom) / HOUR_MS;
          days.set(key, entry);
          resource.activeDays.add(key);

          const weekday = weekdayIndex(day);
          weekdayHours[weekday] += (dayTo - dayFrom) / HOUR_MS;
          weekdayCounts[weekday] += 1;
        }
        day = next;
      }

      let hour = new Date(from);
      hour.setMinutes(0, 0, 0);
      while (hour.getTime() < to) {
        const next = new Date(
          hour.getFullYear(),
          hour.getMonth(),
          hour.getDate(),
          hour.getHours() + 1,
        );
        const hourFrom = Math.max(hour.getTime(), from);
        const hourTo = Math.min(next.getTime(), to);
        if (hourTo > hourFrom) {
          const index = hour.getHours();
          hourHours[index] += (hourTo - hourFrom) / HOUR_MS;
          hourCounts[index] += 1;
        }
        hour = next;
      }
    }

    const enriched = [];
    for (const resource of byId.values()) {
      const rate = resource.hours / periodDays;
      enriched.push({
        id: resource.id,
        name: resource.name,
        group: resource.group,
        type: resource.type,
        bookings: resource.bookings,
        hours: resource.hours,
        activeDays: resource.activeDays.size,
        rate,
        share: hours > 0 ? resource.hours / hours : 0,
        band: bandForRate(rate, bands),
      });
    }

    let busiestDay = null;
    for (const entry of days.values()) {
      if (!busiestDay || entry.hours > busiestDay.hours) busiestDay = entry;
    }

    let busiestWeekday = null;
    weekdayHours.forEach((value, index) => {
      if (value > 0 && (!busiestWeekday || value > busiestWeekday.hours)) {
        busiestWeekday = { index, label: WEEKDAYS[index], hours: value, count: weekdayCounts[index] };
      }
    });

    let busiestHour = null;
    hourHours.forEach((value, hour) => {
      if (value > 0 && (!busiestHour || value > busiestHour.hours)) {
        busiestHour = { hour, label: `${pad(hour)}:00`, hours: value, count: hourCounts[hour] };
      }
    });

    return {
      totals: {
        bookings,
        hours,
        avgHours: bookings > 0 ? hours / bookings : 0,
        activeResources: enriched.filter((resource) => resource.bookings > 0).length,
        resourceCount: enriched.length,
        days: periodDays,
      },
      days: Object.fromEntries(days),
      weekdays: WEEKDAYS.map((label, index) => ({
        index,
        label,
        hours: weekdayHours[index],
        count: weekdayCounts[index],
      })),
      hours: Array.from({ length: 24 }, (_, hour) => ({
        hour,
        label: `${pad(hour)}:00`,
        hours: hourHours[hour],
        count: hourCounts[hour],
      })),
      lengths,
      resources: enriched,
      busiest: { day: busiestDay, weekday: busiestWeekday, hour: busiestHour },
      periodDays,
    };
  }

  function mondayOnOrBefore(date) {
    const offset = weekdayIndex(date);
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() - offset);
  }

  function sundayOnOrAfter(date) {
    const offset = weekdayIndex(date);
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + (6 - offset));
  }

  /**
   * GitHub-style daily grid: Monday-aligned weeks, one cell per day. The
   * intensity scale uses the 95th percentile of daily hours, so a single
   * outlier does not wash out the rest of the year.
   */
  function heatmap(model, period) {
    const days = model?.days || {};
    const start = startOfDay(period.start);
    const end = startOfDay(period.end);
    const gridStart = mondayOnOrBefore(start);
    const gridEnd = sundayOnOrAfter(end);

    const values = Object.values(days)
      .filter((entry) => entry.hours > 0)
      .map((entry) => entry.hours)
      .sort((a, b) => a - b);
    const max = values.length
      ? values[Math.min(values.length - 1, Math.floor(values.length * 0.95))]
      : 0;

    const weeks = [];
    let cursor = new Date(gridStart);
    let previousMonth = "";

    while (cursor <= gridEnd) {
      const week = { days: [], month: "" };
      for (let index = 0; index < 7; index += 1) {
        const date = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + index);
        const key = dayKey(date);
        const inPeriod = date >= start && date <= end;
        const entry = inPeriod ? days[key] : null;
        const hours = entry ? entry.hours : 0;
        const level = !inPeriod || hours <= 0 || max <= 0
          ? 0
          : Math.min(4, 1 + Math.floor((hours / max) * 3.999));
        week.days.push({
          key,
          date,
          inPeriod,
          count: entry ? entry.count : 0,
          hours,
          level,
        });
      }

      const first = week.days.find((day) => day.inPeriod) || week.days[0];
      const month = monthKey(first.date);
      if (month !== previousMonth) {
        week.month = monthLabel(month);
        previousMonth = month;
      }

      weeks.push(week);
      cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 7);
    }

    return { weeks, maxHours: max, start: gridStart, end: gridEnd };
  }

  function wholeDays(value, fallback) {
    const number = Number(value);
    if (!Number.isFinite(number)) return fallback;
    return Math.max(0, Math.round(number));
  }

  function wholeHour(value, fallback, min, max) {
    const number = Number(value);
    if (!Number.isFinite(number)) return fallback;
    return Math.min(max, Math.max(min, Math.round(number)));
  }

  /**
   * The window of the availability grid: `daysBack` days before today and
   * `daysAhead` days after it. `current` is still the Monday of the current
   * week, because week labels and calendar links are Monday-aligned even
   * though the columns start today. Both the model and the content script use
   * this, so the fetch range and the columns agree.
   */
  function dayGridRange(options = {}) {
    const now = options.now instanceof Date ? options.now : new Date();
    const back = wholeDays(options.daysBack, 0);
    const ahead = wholeDays(options.daysAhead, 28);
    const today = startOfDay(now);
    const current = mondayOnOrBefore(today);
    return {
      current,
      start: new Date(today.getFullYear(), today.getMonth(), today.getDate() - back),
      end: new Date(today.getFullYear(), today.getMonth(), today.getDate() + ahead),
    };
  }

  function weekOffset(weekStart, current) {
    return Math.round((weekStart.getTime() - current.getTime()) / DAY_MS / 7);
  }

  function weekLabel(offset, weekStart) {
    if (offset === -1) return "Last week";
    if (offset === 0) return "This week";
    if (offset === 1) return "Next week";
    if (offset === 2) return "In 2 weeks";
    if (offset === 3) return "In 3 weeks";
    if (offset > 3) return `In ${offset} weeks`;
    if (offset === -2) return "2 weeks ago";
    return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(weekStart);
  }

  /**
   * Gives overlapping blocks their own narrow lanes inside a day column. For a
   * multi-unit resource one spare lane stays visible while capacity permits,
   * so a single booking does not read as the whole resource being unavailable.
   */
  function assignDayLanes(blocks, capacity = 1) {
    blocks.sort((a, b) => a.start - b.start || a.end - b.end);
    let cluster = [];
    let laneEnds = [];
    let clusterEnd = -Infinity;
    let peak = 0;

    const finishCluster = () => {
      const visible = peak >= capacity ? peak : Math.max(1, peak + 1);
      for (const item of cluster) item.lanes = visible;
      cluster = [];
      laneEnds = [];
      clusterEnd = -Infinity;
      peak = 0;
    };

    for (const block of blocks) {
      if (cluster.length && block.start >= clusterEnd) finishCluster();
      const units = Math.max(1, Math.floor(Number(block.unitCount ?? block.count) || 1));
      let lane = -1;
      for (let candidate = 0; candidate <= laneEnds.length; candidate += 1) {
        let available = true;
        for (let offset = 0; offset < units; offset += 1) {
          if ((laneEnds[candidate + offset] ?? -Infinity) > block.start) {
            available = false;
            break;
          }
        }
        if (available) {
          lane = candidate;
          break;
        }
      }
      if (lane < 0) lane = laneEnds.length;
      for (let offset = 0; offset < units; offset += 1) laneEnds[lane + offset] = block.end;
      block.lane = lane;
      cluster.push(block);
      clusterEnd = Math.max(clusterEnd, block.end);
      peak = Math.max(peak, lane + units);
    }
    finishCluster();
    return Math.max(0, ...blocks.map((block) => block.lanes));
  }

  /**
   * The availability grid above a single-resource calendar: one column per
   * local day, with bookings and reservations drawn as continuous blocks at
   * their exact start and end times. A booking is clipped to the window and
   * split across the days it touches; `start`/`end` are the drawn segment
   * while `rawStart`/`rawEnd` remain the whole booking for labels. `top` and
   * `height` are percentages of the visible `hourFrom`–`hourTo` axis (which
   * follows local wall-clock hours across a DST change). `options.reserved` are
   * the resource's workshop
   * reservations and count as busy. `options.events` are space-wide Luma
   * events, drawn as markers only. `options.mine` and `options.me` identify
   * the member's own bookings; a mine span missing from the feed is drawn as
   * a booking because it still uses one unit of the resource. A resource's
   * `allocation` is its bookable capacity (default 1).
   *
   * The returned `free` intervals are the merged gaps in which at least one
   * unit is available in the whole window, so the view can name the next free
   * slot instead of making the member infer it from shaded cells.
   */
  function dayGrid(records, resources, options = {}) {
    const range = dayGridRange(options);
    const start = range.start.getTime();
    const end = range.end.getTime();
    const hourFrom = wholeHour(options.hourFrom, 6, 0, 23);
    const hourTo = wholeHour(options.hourTo, 24, hourFrom + 1, 24);

    const ids = new Set();
    let capacity = 1;
    for (const resource of resources || []) {
      if (resource && resource.id != null) ids.add(String(resource.id));
      const allocation = Number(resource?.allocation);
      if (Number.isFinite(allocation) && allocation > 0) {
        capacity = Math.max(capacity, Math.floor(allocation));
      }
    }

    const days = [];
    let cursor = new Date(range.start);
    while (cursor < range.end) {
      days.push({
        key: dayKey(cursor),
        date: new Date(cursor),
        weekIndex: Math.floor(days.length / 7),
        blocks: [],
        events: [],
      });
      cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 1);
    }

    // Group the continuous days by their calendar week. The first and last
    // labels can span fewer than seven columns because the window starts
    // today rather than rewinding to Monday.
    const weeks = [];
    for (const day of days) {
      const weekStart = mondayOnOrBefore(day.date);
      let week = weeks[weeks.length - 1];
      if (!week || dayKey(week.start) !== dayKey(weekStart)) {
        week = {
          index: weeks.length,
          start: weekStart,
          span: 0,
          label: weekLabel(weekOffset(weekStart, range.current), weekStart),
        };
        weeks.push(week);
      }
      day.weekIndex = week.index;
      week.span += 1;
    }

    const dayIndexByKey = new Map(days.map((day, index) => [day.key, index]));

    /** Visits every visible day segment an interval touches. */
    function segmentDays(from, to, visit) {
      let day = startOfDay(new Date(from));
      while (day.getTime() < to) {
        const dayIndex = dayIndexByKey.get(dayKey(day));
        const next = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
        if (dayIndex != null) {
          const axisStart = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hourFrom).getTime();
          const axisEnd = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hourTo).getTime();
          const blockFrom = Math.max(axisStart, from);
          const blockTo = Math.min(axisEnd, to);
          if (blockTo > blockFrom) {
            const axisLength = axisEnd - axisStart;
            visit(days[dayIndex], {
              start: blockFrom,
              end: blockTo,
              top: ((blockFrom - axisStart) / axisLength) * 100,
              height: ((blockTo - blockFrom) / axisLength) * 100,
            });
          }
        }
        day = next;
      }
    }

    const me = options.me && typeof options.me === "object" ? options.me : null;
    const myId = me && me.id != null ? String(me.id) : "";
    const myName = me && me.name ? String(me.name).trim() : "";

    /** The member's own bookings, from `/api/public/bookings/my`. */
    const mine = (Array.isArray(options.mine) ? options.mine : [])
      .filter(Boolean)
      .map((booking) => ({
        id: booking.id != null ? String(booking.id) : "",
        resourceId: booking.resourceId != null ? String(booking.resourceId) : "",
        start: Number(booking.start),
        end: Number(booking.end),
      }))
      .filter((booking) => Number.isFinite(booking.start) && Number.isFinite(booking.end));
    const mineIds = new Set(mine.map((booking) => booking.id).filter(Boolean));
    const busy = [];

    function addBusySpan(span) {
      const from = Math.max(span.start, start);
      const to = Math.min(span.end, end);
      if (to <= from) return false;
      const units = Math.max(1, Math.floor(Number(span.unitCount ?? span.count) || 1));
      busy.push({ start: from, end: to, units });
      segmentDays(from, to, (day, position) => {
        day.blocks.push({
          id: span.id,
          start: position.start,
          end: position.end,
          rawStart: span.start,
          rawEnd: span.end,
          top: position.top,
          height: position.height,
          count: Math.max(1, Math.floor(Number(span.count) || 1)),
          unitCount: units,
          mine: span.mine === true,
          linked: span.linked === true,
          reserved: span.reserved === true,
          name: span.name || "",
          lane: 0,
          lanes: 1,
        });
      });
      return true;
    }

    const seen = new Set();
    const ownedSpans = new Set();
    for (const record of Array.isArray(records) ? records : []) {
      if (!record) continue;
      // Filter first: a linked booking shares its id with the primary record
      // of another resource, so deduping before this would drop this resource's.
      if (!ids.has(String(record.resourceId))) continue;
      const id = record.id != null ? String(record.id) : `${record.resourceId}-${record.start}`;
      if (seen.has(id)) continue;
      seen.add(id);

      const recordStart = Number(record.start);
      const recordEnd = Number(record.end);
      if (!Number.isFinite(recordStart) || !Number.isFinite(recordEnd) || recordEnd <= recordStart) continue;
      if (recordEnd <= start || recordStart >= end) continue;

      // `/api/public/bookings/my` only lists active bookings, so a finished one
      // is recognised here: by its id (a linked booking repeats under the same
      // id on every resource it blocks) or by the member the feed names. An
      // overlapping span alone is not enough: capacity can let another member
      // hold the same slot.
      const owned =
        mineIds.has(id) ||
        (myId !== "" && record.coworkerId === myId) ||
        (myName !== "" && record.coworkerName === myName);
      if (owned) ownedSpans.add(`${recordStart}-${recordEnd}`);

      addBusySpan({
        id,
        start: recordStart,
        end: recordEnd,
        mine: owned,
        linked: record.linked === true,
        reserved: false,
        name: String(record.coworkerName || "").trim(),
      });
    }

    // A booking of the member's whose span is known but missing from the feed
    // still blocks the resource, so draw it rather than only marking a cell.
    for (const booking of mine) {
      if (booking.resourceId && !ids.has(booking.resourceId)) continue;
      if (booking.end <= booking.start || booking.end <= start || booking.start >= end) continue;
      const key = `${booking.start}-${booking.end}`;
      if ((booking.id && seen.has(booking.id)) || ownedSpans.has(key)) continue;
      addBusySpan({
        id: booking.id || `mine-${booking.start}`,
        start: booking.start,
        end: booking.end,
        mine: true,
        linked: false,
        reserved: false,
        name: myName,
      });
    }

    // Workshop reservations block the resource. Exact copies (the events feed
    // and the bookings feed can carry the same span) are one visual block.
    const seenReserved = new Set();
    for (const event of Array.isArray(options.reserved) ? options.reserved : []) {
      if (!event) continue;
      const eventStart = Number(event.start);
      const eventEnd = Number(event.end);
      if (!Number.isFinite(eventStart) || !Number.isFinite(eventEnd) || eventEnd <= eventStart) continue;
      if (eventEnd <= start || eventStart >= end) continue;
      const key = `${eventStart}-${eventEnd}`;
      if (seenReserved.has(key)) continue;
      seenReserved.add(key);
      addBusySpan({
        id: `reserved-${eventStart}`,
        start: eventStart,
        end: eventEnd,
        mine: false,
        linked: event.linked === true,
        reserved: true,
        unitCount: capacity,
        name: String(event.name || "Reserved"),
      });
    }

    // Luma events are space-wide, so they only mark the time they cover; they
    // never make the machine look busy.
    for (const event of Array.isArray(options.events) ? options.events : []) {
      if (!event) continue;
      const eventStart = Number(event.start);
      const eventEnd = Number(event.end);
      if (!Number.isFinite(eventStart) || !Number.isFinite(eventEnd) || eventEnd <= eventStart) continue;
      const from = Math.max(eventStart, start);
      const to = Math.min(eventEnd, end);
      if (to <= from) continue;

      segmentDays(from, to, (day, position) => {
        day.events.push({
          name: String(event.name || ""),
          start: eventStart,
          end: eventEnd,
          top: position.top,
          height: position.height,
          url: event.url || "",
        });
      });
    }

    for (const day of days) assignDayLanes(day.blocks, capacity);

    // A multi-unit resource is only unavailable when every allocated unit is
    // in use. Sweep the booking counts and complement the full-capacity spans
    // into exact free intervals for the summary line.
    const changes = new Map();
    for (const span of busy) {
      changes.set(span.start, (changes.get(span.start) || 0) + span.units);
      changes.set(span.end, (changes.get(span.end) || 0) - span.units);
    }
    const times = [...new Set([start, end, ...changes.keys()])].sort((a, b) => a - b);
    const full = [];
    let active = 0;
    let fullFrom = null;
    for (let index = 0; index < times.length; index += 1) {
      const time = times[index];
      if (index > 0 && time > times[index - 1] && active >= capacity && fullFrom != null) {
        full.push({ start: fullFrom, end: time });
      }
      active += changes.get(time) || 0;
      if (active >= capacity) {
        if (fullFrom == null) fullFrom = time;
      } else {
        fullFrom = null;
      }
    }
    const merged = [];
    for (const span of full) {
      const last = merged[merged.length - 1];
      if (!last || span.start > last.end) {
        merged.push({ start: span.start, end: span.end });
      } else {
        last.end = Math.max(last.end, span.end);
      }
    }
    const free = [];
    let freeFrom = start;
    for (const span of merged) {
      if (span.start > freeFrom) free.push({ start: freeFrom, end: span.start });
      freeFrom = Math.max(freeFrom, span.end);
    }
    if (freeFrom < end) free.push({ start: freeFrom, end });

    return {
      start: range.start,
      end: range.end,
      current: range.current,
      hourFrom,
      hourTo,
      days,
      weeks,
      free,
      capacity,
      resourceCount: ids.size,
    };
  }

  function formatHours(hours) {
    if (!Number.isFinite(hours) || hours <= 0) return "0 h";
    if (hours < 10) return `${hours.toFixed(1)} h`;
    return `${Math.round(hours).toLocaleString("en-GB")} h`;
  }

  function formatRate(rate) {
    if (!Number.isFinite(rate) || rate <= 0) return "—";
    if (rate < 0.1) return "<0.1 h/day";
    return `${rate.toFixed(1)} h/day`;
  }

  globalThis.OneJobStats = {
    PERIODS,
    aggregate,
    bandForRate,
    dayGrid,
    dayGridRange,
    dayKey,
    filterResources,
    formatHours,
    formatRate,
    heatmap,
    monthKey,
    monthKeys,
    monthLabel,
    monthStart,
    nextMonthStart,
    normalizeRecords,
    periodFor,
    periodLabel,
  };
})();
