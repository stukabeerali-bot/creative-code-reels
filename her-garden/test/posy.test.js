import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MAX_STEMS, FULL, KIND_COUNT, clean, add, remove, fill, spread } from '../src/love/posy.js'
import { BLOOMS, KINDS } from '../src/world/layout.js'

test('every flower she can tap has a place in the bouquet', () => {
  assert.equal(KINDS.length, KIND_COUNT)
  assert.equal(new Set(KINDS.map((k) => k.cell)).size, KIND_COUNT)
  for (const bloom of BLOOMS) assert.ok(KINDS.some((k) => k.cell === bloom.cell), bloom.name)
})
test('a bouquet can be all one flower', () => {
  const roses = fill(add([], 4))
  assert.deepEqual(roses, Array(FULL).fill(4))
})
test('filling mixes only the chosen flowers and never removes any', () => {
  assert.deepEqual(fill([0, 5]), [0, 5, 0, 5, 0, 5, 0, 5, 0, 5, 0, 5])
  assert.deepEqual(fill([]), [])
  assert.equal(fill(Array(15).fill(1)).length, 15)
})
test('adding stops at the limit, taking out removes one stem', () => {
  let list = []
  for (let i = 0; i < 30; i++) list = add(list, 2)
  assert.equal(list.length, MAX_STEMS)
  assert.equal(remove(list, 2).length, MAX_STEMS - 1)
  assert.deepEqual(remove([1, 2, 1], 1), [1, 2])
  assert.deepEqual(remove([1], 9), [1])
})
test('saved bouquets are checked, and colours are spread', () => {
  assert.deepEqual(clean([0, 0, 9, 10, -1, 'x', 2.5]), [0, 0, 9])
  assert.deepEqual(clean('nonsense'), [])
  assert.deepEqual(spread([3, 3, 3, 7]), [3, 7, 3, 3])
})
