import { describe, expect, it } from 'vitest';
import { newCampaignOptions } from '../src/app/newGame';
import { defaultOptions, buySnitchInfo, snitchPrice, validBuildingTarget, recallManager } from '../src/sim/api';
import { orderPeopleBySite, selectableOrderPerson } from '../src/app/orderSelection';
import { Sim } from '../src/sim/sim';
import { Rng, PlayRng } from '../src/sim/rng';
import { allBuildings } from '../src/sim/world';
import { isValidAreaTarget } from '../src/sim/execution';
import { raidHeadquarters, originalSuspicionRise } from '../src/sim/systems/fbi';
import { weeklyLaw } from '../src/sim/systems/law';
import { receiveAssetCash } from '../src/sim/finances';

function game() {
  const sim = new Sim({...newCampaignOptions(), seed:404, startHoods:10});
  const w = sim.world, g = sim.playerGang;
  const office = allBuildings(w).find(b => b.isHQ && b.ownerGangId === g.id)!;
  const front = w.buildings[office.frontId!];
  return {sim, w, g, office, front};
}

describe('Release feedback', () => {
  it('resumes the reference play stream including the upper word', () => {
    const rng = new PlayRng(404);
    const snapshot = { rngState: 0 };
    rng.saveTo(snapshot);
    expect(snapshot).toEqual({ rngHigh: 0x130b6cd4, rngState: 0x62c310a1 });
    expect(Array.from({length: 3}, () => rng.next() * 2 ** 32)).toEqual([209992070, 1809349444, 1129004874]);
    rng.saveTo(snapshot);
    const restored = new PlayRng(0, JSON.parse(JSON.stringify(snapshot)));
    expect(restored.int(1, 10)).toBe(3);
    expect(restored.next() * 2 ** 32).toBe(2090262170);
  });
  it('keeps old 32-bit saves on their original stream', () => {
    const { w } = game();
    expect(w.rngHigh).toBeDefined();
    const restored = Sim.fromSave(structuredClone(w));
    expect(restored.rng.next()).toBe(new PlayRng(404).next());
    delete w.rngHigh;
    const old = new Rng(w.rngState);
    expect(Sim.fromSave(w).rng.next()).toBe(old.next());
  });
  it('keeps the boss case off clerks, idle hoods and recruits even after settlement', () => {
    const {w, g, office} = game();
    const members = Object.values(w.people).filter(p => p.gangId === g.id);
    for (const p of members) {
      p.skills.intelligence = 5;
      p.buildingId = office.id;
      p.wanted = 0;
    }
    w.phase = 'week';
    g.fbiRaidWeek = w.week;
    raidHeadquarters(w, new Rng(3), office, w.people[w.fbiIds[0]]);
    weeklyLaw(w, new Rng(4));
    expect(Object.values(w.cases).map(c => c.defendantId)).toEqual([g.bossId]);
    expect(members.filter(p => p.status !== 'active').map(p => p.id)).toEqual([g.bossId]);
  });
  it('never treats a legal asset sale as money handed in by collectors', () => {
    const {w,g} = game();
    receiveAssetCash(w,g,100000,100000);
    expect(originalSuspicionRise(w,g)).toBe(0);
  });
  it('lets a paying shopkeeper be intimidated, protects owned sites, and targets the manager on Kill', () => {
    const {w,g,front} = game();
    const payer = allBuildings(w).find(b => b.protection?.gangId === g.id && b.ownerPersonId != null)!;
    payer.protection!.refusing = false;
    expect(isValidAreaTarget(w,g.id,'intimidate',payer)).toBe(true);
    for (const action of ['raid','bomb','torch','smashUp'] as const) {
      expect(validBuildingTarget(w,g.id,action,front,defaultOptions())).toBe(false);
    }
    expect(selectableOrderPerson(w,g.id,'assault',w.people[front.managerId!])).toBe(false);
    expect(orderPeopleBySite(w,g.id,'kill').get(front.id)).toBe(front.managerId);
  });
  it('uses distinct starting portraits and carries a recalled manager’s route into the week', () => {
    const {sim,w,g,front} = game();
    const members = Object.values(w.people).filter(p => p.gangId === g.id && p.role !== 'boss');
    expect(new Set(members.map(p => p.female + '/' + p.portrait)).size).toBe(members.length);
    const manager = w.people[front.managerId!];
    expect(recallManager(w,g.id,front.id).ok).toBe(true);
    sim.launchWeek();
    expect(manager.dest).not.toBeNull();
  });
  it('charges once per available faction and supplies a usable name from each', () => {
    const {w, g} = game();
    const rival = Object.values(w.gangs).find(x => !x.isPlayer)!;
    const targets = [rival.id, 0];
    const quote = snitchPrice(w, g.id, targets);
    expect(snitchPrice(w, g.id, [...targets, g.id, rival.id])).toBe(quote);
    g.cash = 10000;
    const before = new Set(g.knownPeople);
    expect(buySnitchInfo(w, new Rng(8), g.id, w.snitchIds[0], targets).ok).toBe(true);
    const tips = g.knownPeople.filter(id => !before.has(id)).map(id => w.people[id]);
    expect(tips.some(p => p.gangId === rival.id)).toBe(true);
    expect(tips.some(p => p.gangId == null && g.recruitIds.includes(p.id))).toBe(true);
  });
  it('excludes the boss from ordinary tips and charges the displayed price', () => {
    const {w,g} = game();
    const rival = Object.values(w.gangs).find(x => !x.isPlayer)!;
    g.cash = 10000;
    const quote = snitchPrice(w,g.id,[rival.id]);
    expect(quote).toBeGreaterThan(0);
    expect(buySnitchInfo(w,new Rng(4),g.id,w.snitchIds[0],[rival.id]).ok).toBe(true);
    expect(g.cash).toBe(10000-quote);
    expect(g.knownPeople).not.toContain(rival.bossId);
  });
});
