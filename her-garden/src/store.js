import { create } from 'zustand'

export const useValley = create((set) => ({
  started: false,
  scrolled: 0,
  focus: null,
  sound: false,
  viewMode: 'walk',
  movement: { x: 0, y: 0 },
  mapX: 0,
  mapZ: -24,
  mapHeight: typeof window !== 'undefined' && window.innerWidth < 760 ? 205 : 145,
  mapRotation: 0,
  teleportTarget: null,
  selectedGarden: null,
  selectedRabbit: null,
  rabbitAction: null,
  rabbitActionId: 0,
  set: (patch) => set(patch),
}))

// Per-frame values stay outside React state to avoid frame-by-frame rerenders.
export const live = {
  time: 0,
  pointer: { x: 0, y: -100, z: 0, active: 0 },
  flowerHeads: [],
  headSets: {},
}

export function setHeads(key, list) {
  live.headSets[key] = list
  live.flowerHeads = Object.values(live.headSets).flat()
}
