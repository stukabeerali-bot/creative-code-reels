// The rules for the bouquet she makes. A bouquet is a list of flower kinds, one entry per stem.
export const MAX_STEMS = 18, FULL = 12, KIND_COUNT = 10

export const clean = (list) => (Array.isArray(list) ? list.filter((k) => Number.isInteger(k) && k >= 0 && k < KIND_COUNT).slice(0, MAX_STEMS) : [])
export const add = (list, k) => (list.length < MAX_STEMS && k >= 0 && k < KIND_COUNT ? [...list, k] : list)
export function remove(list, k) {
  const i = list.lastIndexOf(k)
  return i < 0 ? list : list.filter((_, j) => j !== i)
}
/** makes the bouquet a generous one, repeating only the kinds already chosen, in turn */
export function fill(list) {
  const kinds = [...new Set(list)], out = [...list]
  for (let i = 0; kinds.length && out.length < FULL; i++) out.push(kinds[i % kinds.length])
  return out
}
/** one of each kind in turn, so that mixed colours are spread through the bouquet */
export function spread(list) {
  const left = new Map()
  for (const k of list) left.set(k, (left.get(k) || 0) + 1)
  const out = []
  while (out.length < list.length) for (const [k, n] of left) if (n > 0) { out.push(k); left.set(k, n - 1) }
  return out
}
