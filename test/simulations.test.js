import assert from 'node:assert/strict'
import { test } from 'node:test'
import { activateSimulation, SIMULATION_API_PATH } from '../src/api/simulations.js'

test('simulation commands use the same routes and query parameters as Swagger', async t => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (path, request) => {
    calls.push([path, request.method, request.body])
    return new Response(null, { status: 200 })
  })

  for (const provider of ['flight', 'hotel', 'insurance', 'transfer']) {
    await activateSimulation({ provider, action: 'book', count: '9' })
  }
  await activateSimulation({ provider: 'flight', action: 'book', direction: 'RETURN', count: '9' })
  await activateSimulation({ provider: 'hotel', action: 'hang', direction: 'RETURN', count: '2' })
  await activateSimulation({ provider: 'transfer', action: 'cancel', count: '3' })

  assert.deepEqual(calls, [
    '/flight', '/hotel', '/insurance', '/transfer', '/flight?direction=RETURN',
    '/hotel/hang?count=2', '/transfer/cancel?count=3',
  ].map(path => [SIMULATION_API_PATH + path, 'POST', undefined]))
})

test('simulation activation requires the empty success reply from the provider', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response('<html></html>'))
  const request = { provider: 'hotel', action: 'book' }
  await assert.rejects(activateSimulation(request), /неожиданный ответ/)

  fetch.mock.mockImplementation(async () => Response.json(
    { detail: 'Недопустимый параметр' },
    { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
  ))
  await assert.rejects(activateSimulation(request), /Недопустимый параметр/)

  fetch.mock.mockImplementation(async () => new Response(null, { status: 502 }))
  await assert.rejects(activateSimulation(request), /HTTP 502/)
})
