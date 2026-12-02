// Run with: npm test  (node's built-in test runner, no extra dependencies)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { throttle } from '../src/renderer/src/utils/throttle.ts'

test('calls once at the end of the window with the latest arguments', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const calls: number[] = []
  const fn = throttle((n: number) => calls.push(n), 1000)

  fn(1)
  fn(2)
  fn(3)
  assert.deepEqual(calls, [])
  t.mock.timers.tick(999)
  assert.deepEqual(calls, [])
  t.mock.timers.tick(1)
  assert.deepEqual(calls, [3])
})

test('starts a new window after each invocation', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const calls: number[] = []
  const fn = throttle((n: number) => calls.push(n), 1000)

  fn(1)
  t.mock.timers.tick(1000)
  fn(2)
  t.mock.timers.tick(1000)
  assert.deepEqual(calls, [1, 2])
})

test('cancel drops the pending call', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const calls: number[] = []
  const fn = throttle((n: number) => calls.push(n), 1000)

  fn(1)
  fn.cancel()
  t.mock.timers.tick(5000)
  assert.deepEqual(calls, [])
  fn(2)
  t.mock.timers.tick(1000)
  assert.deepEqual(calls, [2])
})
