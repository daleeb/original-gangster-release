import { expect, it } from 'vitest';
import { newCampaignOptions } from '../src/app/newGame';
import { Sim } from '../src/sim/sim';
import { raidHeadquarters, weeklyFbi } from '../src/sim/systems/fbi';
import { weeklyLaw } from '../src/sim/systems/law';
import { allBuildings } from '../src/sim/world';

it('keeps idle staff clear through eight weekly HQ raids and court reviews', () => {
  const sim = new Sim({ ...newCampaignOptions(), seed: 404, startHoods: 10 });
  const w = sim.world, g = sim.playerGang;
  const office = allBuildings(w).find(b => b.isHQ && b.ownerGangId === g.id)!;
  const staff = Object.values(w.people).filter(p => p.gangId === g.id && p.id !== g.bossId);
  expect(staff.length).toBeGreaterThanOrEqual(10);
  for (const p of staff) {
    p.buildingId = office.id;
    p.wanted = 0;
  }
  w.phase = 'week';
  for (w.week = 1; w.week <= 8; w.week++) {
    // Exercise the justice systems in isolation. Force the raid even in
    // weeks when a leader in custody would prevent normal dispatch.
    g.fbiRaidWeek = w.week;
    raidHeadquarters(w, sim.rng, office, w.people[w.fbiIds[0]]);
    weeklyLaw(w, sim.rng);
    weeklyFbi(w, sim.rng);
    expect(staff.filter(p => p.status !== 'active' || p.fbiWarrant).map(p => p.id)).toEqual([]);
    expect(Object.values(w.cases).filter(c => c.gangId === g.id && c.defendantId !== g.bossId)).toEqual([]);
  }
}, 120000);
