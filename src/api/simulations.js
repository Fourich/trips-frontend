export const SIMULATION_API_PATH = '/api/admin/simulate-fail'

export function activateSimulation({ provider, action, direction, count = 1 }) {
  const operation = action === 'book' ? '' : '/' + action
  const attempts = Number(count)
  const parameters = { direction, count: action === 'book' && attempts === 1 ? undefined : attempts }
  return sendSimulationRequest(provider, operation, parameters, 'POST')
}

export function deactivateSimulation({ provider, direction }) {
  return sendSimulationRequest(provider, '', { direction }, 'DELETE')
}

export async function getSimulationStatus({ provider, direction }, signal) {
  const timeout = AbortSignal.timeout(10_000)
  const response = await requestSimulation(provider, '', { direction }, {
    method: 'GET',
    cache: 'no-store',
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  })
  const status = await response.json().catch(() => null)
  if (typeof status?.active !== 'boolean') {
    throw new Error('Провайдер вернул некорректное состояние симуляции.')
  }
  return status.active
}

async function sendSimulationRequest(provider, operation, parameters, method) {
  const response = await requestSimulation(provider, operation, parameters, {
    method,
    signal: AbortSignal.timeout(10_000),
  })
  if ((await response.text()) === '') return
  throw new Error('Вместо подтверждения получен неожиданный ответ.')
}

async function requestSimulation(provider, operation, { direction, count }, options) {
  const parameters = new URLSearchParams()
  if (provider === 'flight' && direction) {
    parameters.set('direction', direction)
  }
  if (count !== undefined) {
    parameters.set('count', count)
  }

  const query = parameters.size ? '?' + parameters : ''
  const response = await fetch(SIMULATION_API_PATH + '/' + provider + operation + query, options)
  if (response.status === 200) return response

  if (response.headers.get('Content-Type')?.includes('json')) {
    const problem = await response.json().catch(() => null)
    if (problem?.detail) throw new Error(problem.detail)
  }

  throw new Error('Провайдер не подтвердил команду (HTTP ' + response.status + ').')
}
