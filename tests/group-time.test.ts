import { expect, it } from 'vitest';
import { bookingProblem, defaultOptions } from '../src/sim/api';
import { blockTour, ringRank, roomForOrders } from '../src/sim/groupTime';
import type { Block, Order, WorldState } from '../src/sim/types';

function job(type: Order['type'], minutes = 100, manpower = 1, preferredHoodId: number | null = null): Order {
  return { type, estimatedMinutes: minutes, targetBuildingIds: [], opts: defaultOptions({ manpower, preferredHoodId }),
    id: 1, state: 'queued', gangId: 1, teamId: 1, targetBlockIds: [], targetPersonId: null, targetPos: null,
    assignedIds: [], cursor: 0, workLeft: 0, results: [], failReason: null, isStreetOrder: false, completedTargets: 0 };
}

it('takes the axes, edges and corners in the reference ring order', () => {
  const offsets = [[0,0],[0,1],[0,-1],[1,0],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1],
    [0,2],[0,-2],[2,0],[-2,0],[1,2],[1,-2],[-1,2],[-1,-2],[2,1],[2,-1],[-2,1],[-2,-1],[2,2],[2,-2],[-2,2],[-2,-2]];
  expect(offsets.map(([x,y]) => ringRank(x,y))).toEqual(offsets.map((_,i) => i));
  const w = { blocks: [{gx:1,gy:0},{gx:0,gy:1}], buildings: [{ blockId:0 },{ blockId:1 },{ blockId:1 }] } as unknown as WorldState;
  const origin = { gx:0, gy:0 } as Block;
  expect(blockTour(w, [0,1,2,2], origin, false)).toEqual({sites:[1,2,0],blocks:2,travel:720});
  expect(blockTour(w, [0,1,2], origin, true).travel).toBe(360);
});

it('reserves named details, checks membership and packs full slots', () => {
  const roster = new Set([1,2]);
  expect(roomForOrders([job('goTo',0,1,1),job('raid',1,1,1)],roster)).toBe(false);
  expect(roomForOrders([job('raid',1,1,3)],roster)).toBe(false);
  expect(roomForOrders([job('raid',300,2,1),job('raid',300,1,1)],roster)).toBe(true);
  expect(roomForOrders([job('raid',300,2,1),job('raid',300,1,2)],roster)).toBe(false);
  expect(roomForOrders([job('goTo'),job('raid',1199),job('raid',1199)],roster)).toBe(true);
  expect(roomForOrders([job('goTo'),job('raid',1200),job('raid',1200)],roster)).toBe(false);
  expect(roomForOrders([job('goTo',0,2),job('adjustProtection')],roster)).toBe(true);
});

it('reserves shared cash and explosives once across crews and releases them on cancellation or edit', () => {
  const bomb = job('bomb'), bribe = job('bribe');
  bribe.opts.amount = 600;
  const w = { buildings:{}, cityLayout: {original:{}}, gangs:{1:{isPlayer:true,cash:1000,teamIds:[1,2],weapons:{explosives:1}}},
    teams:{1:{weapons:{pistol:1},orderIds:[]},2:{weapons:{},orderIds:[3,4]}},orders:{3:bomb,4:bribe} } as unknown as WorldState;
  expect(bookingProblem(w,job('kill',100,2))).toMatch(/firearm/);
  expect(bookingProblem(w,job('ambush'))).toBeNull();
  expect(bookingProblem(w,bomb)).toMatch(/explosives/);
  expect(bookingProblem(w,bribe)).toMatch(/promised/);
  expect(bookingProblem(w,bribe,4)).toBeNull();
  bomb.state = 'cancelled';
  expect(bookingProblem(w,bomb)).toBeNull();
  w.gangs[1].isPlayer = false;
  expect(bookingProblem(w,job('ambush',100,2))).toBeNull();
});
