import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, "..", "src");

function loadStats() {
  const context = vm.createContext({ console, Date, Intl });
  vm.runInContext(readFileSync(join(src, "lib/stats.js"), "utf8"), context, {
    filename: "lib/stats.js",
  });
  return context.OneJobStats;
}

const S = loadStats();

/** Values created inside the vm context use a different realm's prototypes. */
function plain(value) {
  return JSON.parse(JSON.stringify(value));
}

const RESOURCES = [
  { id: "10", name: "Large CNC", group: "Machines: CNC", type: "machines" },
  { id: "11", name: "Laser", group: "Machines: Laser", type: "machines" },
  { id: "12", name: "Lab", group: "Labs: Outdoor", type: "labs" },
];

/** Local wall-clock stamp, so the tests do not depend on the CI timezone. */
function at(day, hour, minute = 0) {
  return new Date(2026, 0, day, hour, minute).getTime();
}

test("periodFor ends today and starts on the right day", () => {
  const now = new Date(2026, 10, 11, 14, 30);

  const year = S.periodFor("12m", now);
  assert.equal(year.start.getFullYear(), 2025);
  assert.equal(year.start.getMonth(), 10);
  assert.equal(year.start.getDate(), 11);
  assert.equal(year.start.getHours(), 0);
  assert.equal(year.end.getTime(), now.getTime());

  const quarter = S.periodFor("3m", now);
  assert.equal(quarter.start.getMonth(), 7);
  assert.equal(quarter.start.getDate(), 11);

  const weeks = S.periodFor("4w", now);
  assert.equal(weeks.start.getMonth(), 9);
  assert.equal(weeks.start.getDate(), 15);
});

test("periodFor clamps to the target month's last day", () => {
  const period = S.periodFor("3m", new Date(2026, 4, 31));
  assert.equal(period.start.getMonth(), 1);
  assert.equal(period.start.getDate(), 28);
});

test("periodFor gives a year's worth of days", () => {
  const period = S.periodFor("12m", new Date(2026, 10, 11, 12));
  const model = S.aggregate([], [], period);
  assert.ok(model.periodDays >= 365 && model.periodDays <= 367);
});

test("monthKeys covers every touched calendar month", () => {
  const keys = S.monthKeys(new Date(2025, 10, 11), new Date(2026, 10, 11));
  assert.equal(keys[0], "2025-11");
  assert.equal(keys[keys.length - 1], "2026-11");
  assert.equal(keys.length, 13);
  assert.equal(S.monthLabel("2026-01"), "Jan");
  assert.equal(S.monthStart("2026-01").getDate(), 1);
  assert.equal(S.nextMonthStart("2026-12").getFullYear(), 2027);
});

test("normalizeRecords drops events, invalid spans and duplicates", () => {
  const parse = (value) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : { stamp: date.getTime() };
  };
  const payload = [
    { id: 1, resourceId: 10, start: "2026-01-05T10:00:00Z", end: "2026-01-05T12:00:00Z" },
    { id: 1, resourceId: 10, start: "2026-01-05T10:00:00Z", end: "2026-01-05T12:00:00Z" },
    { id: 2, resourceId: 0, start: "2026-01-05T10:00:00Z", end: "2026-01-05T12:00:00Z" },
    { id: 5, resourceId: 12, event: true, start: "2026-01-05T10:00:00Z", end: "2026-01-05T12:00:00Z" },
    { id: 3, resourceId: 11, start: "2026-01-05T12:00:00Z", end: "2026-01-05T10:00:00Z" },
    { id: 4, resourceId: 11, start: "nope", end: "2026-01-05T10:00:00Z" },
  ];

  const records = plain(S.normalizeRecords(payload, parse));
  assert.equal(records.length, 1);
  assert.equal(records[0].id, "1");
  assert.equal(records[0].resourceId, "10");
  assert.equal(records[0].start, new Date("2026-01-05T10:00:00Z").getTime());
  assert.equal(records[0].end, new Date("2026-01-05T12:00:00Z").getTime());
});

test("normalizeRecords keeps a linked record per resource when asked", () => {
  const parse = (value) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : { stamp: date.getTime() };
  };
  const payload = [
    { id: 7, resourceId: 10, isLinked: false, start: "2026-01-05T10:00:00Z", end: "2026-01-05T11:30:00Z" },
    { id: 7, resourceId: 11, isLinked: true, start: "2026-01-05T10:00:00Z", end: "2026-01-05T11:30:00Z" },
  ];

  assert.equal(plain(S.normalizeRecords(payload, parse)).length, 1);
  const perResource = plain(S.normalizeRecords(payload, parse, { perResource: true }));
  assert.equal(perResource.length, 2);
  assert.deepEqual(
    perResource.map((record) => record.resourceId),
    ["10", "11"],
  );
});

test("aggregate clips, splits days and hours, and keeps zero-booking resources", () => {
  const start = new Date(2026, 0, 5);
  const end = new Date(2026, 0, 7);
  const records = [
    { id: "a", resourceId: "10", start: at(5, 22), end: at(6, 2) },
    { id: "b", resourceId: "10", start: at(6, 9), end: at(6, 11) },
    { id: "c", resourceId: "11", start: at(5, 10), end: at(5, 11) },
  ];
  const model = S.aggregate(records, RESOURCES, { start, end }, { bands: [0.5, 1.5, 3] });

  assert.equal(model.totals.bookings, 3);
  assert.equal(model.totals.hours, 7);
  assert.equal(model.totals.activeResources, 2);
  assert.equal(model.totals.resourceCount, 3);
  assert.equal(model.totals.days, 2);

  assert.deepEqual(plain(model.days["2026-01-05"]), {
    key: "2026-01-05",
    count: 2,
    hours: 3,
  });
  assert.deepEqual(plain(model.days["2026-01-06"]), {
    key: "2026-01-06",
    count: 2,
    hours: 4,
  });

  const cnc = model.resources.find((resource) => resource.id === "10");
  assert.equal(cnc.bookings, 2);
  assert.equal(cnc.hours, 6);
  assert.equal(cnc.activeDays, 2);
  assert.equal(cnc.rate, 3);
  assert.equal(cnc.band, 3);
  assert.equal(cnc.share, 6 / 7);

  const laser = model.resources.find((resource) => resource.id === "11");
  assert.equal(laser.rate, 0.5);
  assert.equal(laser.band, 1);

  const lab = model.resources.find((resource) => resource.id === "12");
  assert.equal(lab.bookings, 0);
  assert.equal(lab.band, 0);

  assert.equal(model.busiest.weekday.index, 1);
  assert.equal(model.busiest.hour.hour, 10);
  assert.equal(model.busiest.hour.hours, 2);
  assert.equal(model.busiest.day.key, "2026-01-06");

  assert.deepEqual(plain(model.lengths.map((bucket) => bucket.count)), [0, 1, 1, 1, 0]);
});

test("aggregate clips a booking that starts before the period", () => {
  const start = new Date(2026, 0, 5);
  const end = new Date(2026, 0, 5, 12);
  const records = [{ id: "x", resourceId: "10", start: at(4, 22), end: at(5, 2) }];

  const model = S.aggregate(records, RESOURCES, { start, end });
  assert.equal(model.totals.bookings, 1);
  assert.equal(model.totals.hours, 2);
  assert.equal(model.days["2026-01-05"].hours, 2);
});

test("aggregate ignores unknown resources and duplicate records", () => {
  const start = new Date(2026, 0, 5);
  const end = new Date(2026, 0, 6);
  const records = [
    { id: "a", resourceId: "999", start: at(5, 10), end: at(5, 11) },
    { id: "b", resourceId: "10", start: at(5, 10), end: at(5, 11) },
    { id: "b", resourceId: "10", start: at(5, 10), end: at(5, 11) },
  ];

  const model = S.aggregate(records, RESOURCES, { start, end });
  assert.equal(model.totals.bookings, 1);
  assert.equal(model.totals.hours, 1);
});

test("heatmap aligns weeks to Monday and marks days outside the period", () => {
  const start = new Date(2026, 0, 7);
  const end = new Date(2026, 0, 9);
  const model = S.aggregate([], RESOURCES, { start, end });
  const heat = S.heatmap(model, { start, end });

  assert.equal(heat.weeks.length, 1);
  assert.equal(heat.weeks[0].days[0].key, "2026-01-05");
  assert.equal(heat.weeks[0].days[0].inPeriod, false);
  assert.equal(heat.weeks[0].days[2].inPeriod, true);
  assert.equal(heat.weeks[0].days[6].inPeriod, false);
  assert.equal(heat.weeks[0].month, "Jan");
  assert.equal(heat.maxHours, 0);
});

test("heatmap levels scale to the busiest day", () => {
  const start = new Date(2026, 0, 5);
  const end = new Date(2026, 0, 8);
  const records = [
    { id: "a", resourceId: "10", start: at(5, 9), end: at(5, 17) },
    { id: "b", resourceId: "11", start: at(6, 9), end: at(6, 10) },
  ];
  const model = S.aggregate(records, RESOURCES, { start, end });
  const heat = S.heatmap(model, { start, end });

  const monday = heat.weeks[0].days[0];
  const tuesday = heat.weeks[0].days[1];
  assert.equal(monday.hours, 8);
  assert.equal(monday.level, 4);
  assert.ok(tuesday.level >= 1 && tuesday.level < 4);
});

test("filterResources narrows a menu scope", () => {
  assert.equal(S.filterResources(RESOURCES, null).length, 3);
  assert.equal(S.filterResources(RESOURCES, {}).length, 3);
  assert.deepEqual(
    plain(S.filterResources(RESOURCES, { type: "machines" }).map((resource) => resource.id)),
    ["10", "11"],
  );
  assert.deepEqual(
    plain(
      S.filterResources(RESOURCES, { type: "machines", group: "Machines: CNC" }).map(
        (resource) => resource.id,
      ),
    ),
    ["10"],
  );
  assert.deepEqual(plain(S.filterResources(RESOURCES, { type: "labs", group: "Machines: CNC" })), []);
});

test("bands and formatters", () => {  const bands = [0.5, 1.5, 3];
  assert.equal(S.bandForRate(0, bands), 0);
  assert.equal(S.bandForRate(0.4, bands), 1);
  assert.equal(S.bandForRate(0.5, bands), 1);
  assert.equal(S.bandForRate(0.6, bands), 2);
  assert.equal(S.bandForRate(1.5, bands), 2);
  assert.equal(S.bandForRate(1.6, bands), 3);
  assert.equal(S.bandForRate(3, bands), 3);
  assert.equal(S.bandForRate(3.1, bands), 4);

  assert.equal(S.formatHours(0), "0 h");
  assert.equal(S.formatHours(1.2), "1.2 h");
  assert.equal(S.formatHours(12.4), "12 h");
  assert.equal(S.formatRate(0), "—");
  assert.equal(S.formatRate(0.05), "<0.1 h/day");
  assert.equal(S.formatRate(2.1), "2.1 h/day");
});

/** Local wall-clock stamp in the dayGrid tests' window (November 2026). */
function nov(day, hour, minute = 0) {
  return new Date(2026, 10, day, hour, minute).getTime();
}

function gridDay(model, day) {
  return model.days.find((entry) => entry.date.getMonth() === 10 && entry.date.getDate() === day);
}

test("dayGrid lays out twenty-eight future days grouped by calendar week", () => {
  const model = S.dayGrid([], [{ id: "10" }], { now: new Date(2026, 10, 11, 14, 30) });

  assert.equal(model.days.length, 28);
  assert.equal(model.days[0].key, "2026-11-11");
  assert.equal(model.days[27].key, "2026-12-08");
  assert.deepEqual(
    plain(model.weeks.map((week) => week.label)),
    ["This week", "Next week", "In 2 weeks", "In 3 weeks", "In 4 weeks"],
  );
  assert.deepEqual(plain(model.weeks.map((week) => week.span)), [5, 7, 7, 7, 2]);
  assert.equal(model.days[0].weekIndex, 0);
  assert.equal(model.days[5].weekIndex, 1);
  assert.deepEqual(plain(model.free), [{ start: model.start.getTime(), end: model.end.getTime() }]);
});

test("dayGrid honours daysBack and daysAhead", () => {
  const model = S.dayGrid([], [{ id: "10" }], {
    now: new Date(2026, 10, 11, 12),
    daysBack: 0,
    daysAhead: 14,
  });

  assert.equal(model.days.length, 14);
  assert.equal(model.days[0].key, "2026-11-11");
  assert.deepEqual(plain(model.weeks.map((week) => week.label)), ["This week", "Next week", "In 2 weeks"]);
  assert.deepEqual(plain(model.weeks.map((week) => week.span)), [5, 7, 2]);
});

test("dayGrid draws exact booking times and splits them across midnight", () => {
  const records = [
    { id: "1", resourceId: "10", start: nov(10, 9, 15), end: nov(10, 11, 45) },
    { id: "2", resourceId: "10", start: nov(10, 23, 15), end: nov(11, 7, 30) },
    // A different resource is not part of this grid.
    { id: "3", resourceId: "11", start: nov(10, 9), end: nov(10, 12) },
  ];
  const model = S.dayGrid(records, [{ id: "10" }], { now: new Date(2026, 10, 10, 12) });
  const tenth = gridDay(model, 10);
  const eleventh = gridDay(model, 11);

  assert.equal(tenth.blocks.length, 2);
  assert.equal(tenth.blocks[0].start, nov(10, 9, 15));
  assert.equal(tenth.blocks[0].end, nov(10, 11, 45));
  assert.equal(tenth.blocks[0].rawStart, nov(10, 9, 15));
  assert.equal(model.hourFrom, 6);
  assert.equal(model.hourTo, 24);
  assert.ok(Math.abs(tenth.blocks[0].top - (((9.25 - 6) / 18) * 100)) < 0.0001);
  assert.ok(Math.abs(tenth.blocks[0].height - ((2.5 / 18) * 100)) < 0.0001);

  assert.equal(tenth.blocks[1].start, nov(10, 23, 15));
  assert.equal(tenth.blocks[1].end, nov(11, 0));
  assert.equal(tenth.blocks[1].rawEnd, nov(11, 7, 30));
  assert.equal(tenth.blocks[1].top, ((23.25 - 6) / 18) * 100);

  assert.equal(eleventh.blocks.length, 1);
  assert.equal(eleventh.blocks[0].start, nov(11, 6));
  assert.equal(eleventh.blocks[0].end, nov(11, 7, 30));
  assert.equal(eleventh.blocks[0].rawStart, nov(10, 23, 15));
  assert.equal(eleventh.blocks[0].top, 0);
  assert.ok(Math.abs(eleventh.blocks[0].height - ((1.5 / 18) * 100)) < 0.0001);
});

test("dayGrid gives overlapping blocks their own lanes", () => {
  const records = [
    { id: "1", resourceId: "10", start: nov(10, 9), end: nov(10, 12) },
    { id: "2", resourceId: "10", start: nov(10, 10), end: nov(10, 11) },
    { id: "3", resourceId: "10", start: nov(10, 11), end: nov(10, 13) },
    // A later block outside the overlap cluster keeps the full column width.
    { id: "4", resourceId: "10", start: nov(10, 14), end: nov(10, 15) },
  ];
  const model = S.dayGrid(records, [{ id: "10" }], { now: new Date(2026, 10, 10, 12) });
  const blocks = gridDay(model, 10).blocks;

  assert.deepEqual(plain(blocks.map((block) => block.lane)), [0, 1, 1, 0]);
  assert.deepEqual(plain(blocks.map((block) => block.lanes)), [2, 2, 2, 1]);
});

test("dayGrid keeps multi-unit capacity available until every unit is busy", () => {
  const records = [
    { id: "1", resourceId: "10", start: nov(10, 9), end: nov(10, 11) },
    { id: "2", resourceId: "10", start: nov(10, 10), end: nov(10, 12) },
    { id: "3", resourceId: "10", start: nov(10, 10, 30), end: nov(10, 11, 30) },
    // One booking later in the day uses one unit but leaves two available.
    { id: "4", resourceId: "10", start: nov(10, 14), end: nov(10, 15) },
  ];
  const model = S.dayGrid(records, [{ id: "10", allocation: 3 }], {
    now: new Date(2026, 10, 10, 12),
  });
  const blocks = gridDay(model, 10).blocks;

  assert.equal(model.capacity, 3);
  assert.equal(model.free.length, 2);
  assert.equal(model.free[0].end, nov(10, 10, 30));
  assert.equal(model.free[1].start, nov(10, 11));
  assert.deepEqual(plain(blocks.map((block) => block.lanes)), [3, 3, 3, 2]);
});

test("dayGrid merges adjacent busy spans into exact free gaps", () => {
  const records = [
    { id: "1", resourceId: "10", start: nov(10, 9), end: nov(10, 10) },
    { id: "2", resourceId: "10", start: nov(10, 10), end: nov(10, 11) },
    { id: "3", resourceId: "10", start: nov(10, 10, 30), end: nov(10, 12) },
  ];
  const model = S.dayGrid(records, [{ id: "10" }], { now: new Date(2026, 10, 10, 12) });

  assert.equal(model.free.length, 2);
  assert.equal(model.free[0].start, model.start.getTime());
  assert.equal(model.free[0].end, nov(10, 9));
  assert.equal(model.free[1].start, nov(10, 12));
  assert.equal(model.free[1].end, model.end.getTime());
});

test("dayGrid marks Luma events at exact times without making the machine busy", () => {
  const events = [
    { name: "Workshop", start: nov(10, 17), end: nov(10, 18, 30) },
    // Outside the 28-day window.
    { name: "Outside", start: nov(30, 9), end: nov(30, 10) },
  ];
  const model = S.dayGrid([], [{ id: "10" }], {
    now: new Date(2026, 10, 10, 12),
    events,
  });
  const day = gridDay(model, 10);

  assert.equal(day.events.length, 1);
  assert.equal(day.events[0].name, "Workshop");
  assert.equal(day.events[0].start, nov(10, 17));
  assert.equal(day.events[0].end, nov(10, 18, 30));
  assert.equal(day.events[0].top, ((17 - 6) / 18) * 100);
  assert.equal(day.blocks.length, 0);
  assert.deepEqual(plain(model.free), [{ start: model.start.getTime(), end: model.end.getTime() }]);
});

test("dayGrid draws the member's own active booking even when the feed misses it", () => {
  const mine = [{ start: nov(10, 9, 15), end: nov(10, 11, 45) }];
  const model = S.dayGrid([], [{ id: "10" }], {
    now: new Date(2026, 10, 10, 12),
    mine,
  });
  const [block] = gridDay(model, 10).blocks;

  assert.equal(block.mine, true);
  assert.equal(block.start, nov(10, 9, 15));
  assert.equal(block.end, nov(10, 11, 45));
  assert.equal(model.free[0].end, nov(10, 9, 15));
  assert.equal(model.free[1].start, nov(10, 11, 45));
});

/**
 * `/api/public/bookings/my` only lists active bookings, so a booking that has
 * finished has to be recognised in the calendar feed instead: by the member
 * the feed names, or by the id a linked booking repeats on every resource.
 */
test("dayGrid marks a finished booking of the member's by the feed's coworker", () => {
  const records = [
    {
      id: "7",
      resourceId: "10",
      start: nov(10, 9),
      end: nov(10, 11),
      coworkerId: "5001",
      coworkerName: "Alex Kim",
    },
    {
      id: "8",
      resourceId: "10",
      start: nov(10, 13),
      end: nov(10, 15),
      coworkerId: "5002",
      coworkerName: "Sam Ortiz",
    },
  ];
  const model = S.dayGrid(records, [{ id: "10" }], {
    now: new Date(2026, 10, 10, 12),
    me: { id: "5001", name: "Alex Kim" },
  });
  const blocks = gridDay(model, 10).blocks;

  assert.equal(blocks[0].mine, true);
  assert.equal(blocks[0].name, "Alex Kim");
  assert.equal(blocks[1].mine, false);
  assert.equal(blocks[1].name, "Sam Ortiz");

  // Without the id the name still identifies the member.
  const byName = S.dayGrid(records, [{ id: "10" }], {
    now: new Date(2026, 10, 10, 12),
    me: { id: "", name: "Alex Kim" },
  });
  assert.equal(gridDay(byName, 10).blocks[0].mine, true);
});

test("dayGrid does not claim another member's overlapping booking", () => {
  const records = [
    {
      id: "8",
      resourceId: "10",
      start: nov(10, 9),
      end: nov(10, 11),
      coworkerId: "5002",
      coworkerName: "Sam Ortiz",
    },
  ];
  const mine = [{ id: "9", resourceId: "10", start: nov(10, 9), end: nov(10, 11) }];
  const model = S.dayGrid(records, [{ id: "10" }], {
    now: new Date(2026, 10, 10, 12),
    mine,
    me: { id: "5001", name: "Alex Kim" },
  });
  const blocks = gridDay(model, 10).blocks;

  assert.equal(blocks.length, 2);
  assert.deepEqual(plain(blocks.map((block) => block.mine)), [false, true]);
});

test("dayGrid marks a linked booking of the member's by id without duplicating it", () => {
  const records = [
    // The member booked the lab; the feed repeats that booking on the machine
    // it blocks, under the same id and another resource.
    {
      id: "42",
      resourceId: "10",
      start: nov(10, 9),
      end: nov(10, 11),
      linked: true,
      coworkerId: "5009",
      coworkerName: "Someone Else",
    },
  ];
  const mine = [{ id: "42", resourceId: "99", start: nov(10, 9), end: nov(10, 11) }];
  const model = S.dayGrid(records, [{ id: "10" }], {
    now: new Date(2026, 10, 10, 12),
    mine,
  });
  const blocks = gridDay(model, 10).blocks;

  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].mine, true);
  assert.equal(blocks[0].linked, true);
});

test("dayGrid draws workshop reservations as exact busy blocks", () => {
  const reserved = [
    { name: "CNC Workshop", start: nov(20, 9), end: nov(20, 12) },
    { name: "CNC Workshop copy", start: nov(20, 9), end: nov(20, 12) },
  ];
  const model = S.dayGrid([], [{ id: "10" }], {
    now: new Date(2026, 10, 10, 12),
    reserved,
  });
  const blocks = gridDay(model, 20).blocks;

  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].reserved, true);
  assert.equal(blocks[0].name, "CNC Workshop");
  assert.equal(blocks[0].start, nov(20, 9));
  assert.equal(blocks[0].end, nov(20, 12));
  assert.equal(model.free.at(-1).start, nov(20, 12));
});

test("dayGrid draws a workshop reservation across every unit of a multi-unit resource", () => {
  const model = S.dayGrid([], [{ id: "10", allocation: 3 }], {
    now: new Date(2026, 10, 10, 12),
    reserved: [{ name: "MK4 workshop", start: nov(10, 9), end: nov(10, 11) }],
  });
  const [block] = gridDay(model, 10).blocks;

  assert.equal(block.reserved, true);
  assert.equal(block.count, 1);
  assert.equal(block.unitCount, 3);
  assert.equal(block.lane, 0);
  assert.equal(block.lanes, 3);
  assert.equal(model.free.length, 2);
  assert.equal(model.free[0].end, nov(10, 9));
  assert.equal(model.free[1].start, nov(10, 11));
});

test("dayGrid counts a linked booking on the resource it is linked to", () => {
  const parse = (value) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : { stamp: date.getTime() };
  };
  const start = nov(10, 10);
  const end = nov(10, 11, 30);
  const payload = [
    { id: 7, resourceId: 10, start: new Date(start).toISOString(), end: new Date(end).toISOString() },
    {
      id: 7,
      resourceId: 11,
      isLinked: true,
      start: new Date(start).toISOString(),
      end: new Date(end).toISOString(),
    },
  ];
  const records = S.normalizeRecords(payload, parse, { perResource: true });
  const model = S.dayGrid(records, [{ id: "11" }], { now: new Date(2026, 10, 10, 12) });
  const [block] = gridDay(model, 10).blocks;

  assert.equal(block.start, start);
  assert.equal(block.end, end);
  assert.equal(block.linked, true);
});

test("an empty dayGrid is twenty-eight free days", () => {
  const model = S.dayGrid([], [{ id: "10" }], { now: new Date(2026, 10, 10, 12) });

  assert.equal(model.days.length, 28);
  for (const day of model.days) {
    assert.deepEqual(plain(day.blocks), []);
    assert.deepEqual(plain(day.events), []);
  }
  assert.deepEqual(plain(model.free), [{ start: model.start.getTime(), end: model.end.getTime() }]);
});

test("an empty period still produces a grid and zero totals", () => {
  const start = new Date(2026, 0, 5);
  const end = new Date(2026, 0, 6);
  const model = S.aggregate([], [], { start, end });

  assert.equal(model.totals.bookings, 0);
  assert.equal(model.totals.hours, 0);
  assert.equal(model.totals.avgHours, 0);
  assert.equal(model.totals.resourceCount, 0);
  assert.equal(model.busiest.day, null);
  assert.equal(model.busiest.weekday, null);
  assert.equal(model.busiest.hour, null);
  assert.deepEqual(plain(model.lengths.map((bucket) => bucket.count)), [0, 0, 0, 0, 0]);

  const heat = S.heatmap(model, { start, end });
  assert.ok(heat.weeks.length >= 1);
  assert.equal(heat.maxHours, 0);
});
