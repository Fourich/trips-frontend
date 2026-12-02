import assert from 'node:assert/strict'
import { test } from 'node:test'
import { activateSimulation, deactivateSimulation, getSimulationStatus, SIMULATION_API_PATH } from '../src/api/simulations.js'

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
  await activateSimulation({ provider: 'flight', action: 'hang', direction: 'OUTBOUND', count: '2' })
  await activateSimulation({ provider: 'flight', action: 'cancel', direction: 'RETURN', count: '3' })
  await activateSimulation({ provider: 'hotel', action: 'hang', direction: 'RETURN', count: '2' })
  await activateSimulation({ provider: 'transfer', action: 'cancel', count: '3' })
  await deactivateSimulation({ provider: 'flight', direction: 'RETURN' })
  await deactivateSimulation({ provider: 'hotel' })

  assert.deepEqual(calls, [
    '/flight?count=9', '/hotel?count=9', '/insurance?count=9', '/transfer?count=9',
    '/flight?direction=RETURN&count=9',
    '/flight/hang?direction=OUTBOUND&count=2', '/flight/cancel?direction=RETURN&count=3',
    '/hotel/hang?count=2', '/transfer/cancel?count=3',
  ].map(path => [SIMULATION_API_PATH + path, 'POST', undefined]).concat([
    [SIMULATION_API_PATH + '/flight?direction=RETURN', 'DELETE', undefined],
    [SIMULATION_API_PATH + '/hotel', 'DELETE', undefined],
  ]))
})

test('simulation status reads the pending state for the requested direction', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ active: true }))
  const scope = { provider: 'flight', direction: 'RETURN' }
  assert.equal(await getSimulationStatus(scope), true)
  const [path, request] = fetch.mock.calls[0].arguments
  assert.equal(path, SIMULATION_API_PATH + '/flight?direction=RETURN')
  assert.equal(request.method, 'GET')
  assert.equal(request.cache, 'no-store')

  fetch.mock.mockImplementation(async () => Response.json({ active: false }))
  assert.equal(await getSimulationStatus(scope), false)

  fetch.mock.mockImplementation(async () => new Response('<html></html>'))
  await assert.rejects(getSimulationStatus(scope), /некорректное состояние/)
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
