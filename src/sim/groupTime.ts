import { MINUTES_PER_WEEK, ORDERS } from './constants';
import type { Block, ID, Order, Team, WorldState } from './types';
import { crewPeople, readyForPlanning } from './orderStaffing';

export function firearmCount(team: Team): number {
  return Object.entries(team.weapons).reduce((n, [kind, count]) => n + (kind === 'explosives' ? 0 : count), 0);
}

// The ring walk visits the axes S,N,E,W, then pairs of edges and finally corners.
// Ranking the occupied blocks avoids probing every empty square in the city.
export function ringRank(dx: number, dy: number): number {
  const x = Math.abs(dx), y = Math.abs(dy), r = Math.max(x, y);
  if (!r) return 0;
  const start = (2 * r - 1) ** 2;
  if (!x) return start + Number(dy < 0);
  if (!y) return start + 2 + Number(dx < 0);
  const base = start + 4 + 8 * (Math.min(x, y) - 1);
  return base + (y >= x ? 2 * Number(dx < 0) + Number(dy < 0) : 4 + 2 * Number(dx < 0) + Number(dy < 0));
}

export function blockTour(w: WorldState, ids: ID[], origin: Block, car: boolean) {
  const pending = new Map<Block, ID[]>();
  for (const id of new Set(ids)) {
    const b = w.buildings[id];
    if (!b) continue;
    const block = w.blocks[b.blockId];
    if (!pending.has(block)) pending.set(block, []);
    pending.get(block)!.push(id);
  }
  const sites: ID[] = [];
  const blocks = pending.size;
  let travel = 0, from = origin;
  while (pending.size) {
    let next = from, rank = Infinity;
    for (const b of pending.keys()) {
      const k = ringRank(b.gx - from.gx, b.gy - from.gy);
      if (k < rank) { rank = k; next = b; }
    }
    travel += (Math.abs(next.gx - from.gx) + Math.abs(next.gy - from.gy)) * (car ? 120 : 240);
    sites.push(...pending.get(next)!);
    pending.delete(next);
    from = next;
  }
  return { sites, blocks, travel };
}

// Group time check. A named person reserves their largest detail, even if the
// remaining jobs only take part of their week. Other bookings occupy 24 slots.
export function roomForOrders(orders: Order[], people: Set<ID>): boolean {
  const named = new Map<ID, { time: number; crew: number }>();
  let free = people.size;
  const bins: Order[][] = [[], [], [], []];
  for (const o of orders) {
    if (o.type === 'adjustProtection') continue;
    const { manpower, preferredHoodId, priority } = o.opts;
    const duration = ORDERS[o.type].wholeWeek ? MINUTES_PER_WEEK : o.estimatedMinutes;
    if (duration > MINUTES_PER_WEEK || manpower < 1) return false;
    if (preferredHoodId != null) {
      if (!people.has(preferredHoodId)) return false;
      const group = named.get(preferredHoodId) ?? { time: 0, crew: 0 };
      group.time += duration;
      if (group.time > MINUTES_PER_WEEK) return false;
      group.crew = Math.max(group.crew, manpower);
      named.set(preferredHoodId, group);
    } else if (duration === MINUTES_PER_WEEK) free -= manpower;
    else bins[(o.targetBuildingIds.length <= 1 ? 0 : 2) + Number(priority)].push(o);
  }
  for (const group of named.values()) free -= group.crew;
  if (free < 0) return false;
  const rows = Array<number>(free).fill(0);
  const slots = (o: Order) => Math.floor(o.estimatedMinutes * 24 / MINUTES_PER_WEEK) + 1;
  for (const bin of bins) {
    bin.reverse().sort((a, b) => b.opts.manpower - a.opts.manpower || slots(b) - slots(a));
    for (let s = 0; s < 24 && bin.length; s++) {
      for (let r = 0; r < free && bin.length; r++) {
        if (rows[r] > s) continue;
        let end = r + 1;
        while (end < free && rows[end] <= s) end++;
        const i = bin.findIndex(o => o.opts.manpower <= end - r);
        if (i < 0) continue;
        const [job] = bin.splice(i, 1);
        const stop = s + slots(job);
        if (stop > 24) return false;
        rows.fill(stop, r, r + job.opts.manpower);
        r += job.opts.manpower - 1;
      }
    }
    if (bin.length) return false;
  }
  return true;
}

export function fitsRoster(w: WorldState, team: Team, next: Order, replacing?: ID) {
  if (!w.cityLayout?.original || !w.gangs[team.gangId].isPlayer) return true;
  const queued = team.orderIds.map(id => w.orders[id]).filter(o => o?.state === 'queued' && o.id !== replacing);
  const active = crewPeople(w, team).filter(p => readyForPlanning(w, p));
  return roomForOrders([...queued, next], new Set(active.map(p => p.id)));
}
