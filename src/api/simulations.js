export const SIMULATION_API_PATH = '/api/admin/simulate-fail'

export async function activateSimulation({ provider, action, direction, count }) {
  const parameters = new URLSearchParams()
  if (action === 'book' && provider === 'flight' && direction) {
    parameters.set('direction', direction)
  } else if (action !== 'book') {
    parameters.set('count', count)
  }

  const operation = action === 'book' ? '' : '/' + action
  const query = parameters.size ? '?' + parameters : ''
  const response = await fetch(SIMULATION_API_PATH + '/' + provider + operation + query, {
    method: 'POST',
    signal: AbortSignal.timeout(10_000),
  })

  if (response.status === 200) {
    if ((await response.text()) === '') return
    throw new Error('Вместо подтверждения получен неожиданный ответ.')
  }

  if (response.headers.get('Content-Type')?.includes('json')) {
    const problem = await response.json().catch(() => null)
    if (problem?.detail) throw new Error(problem.detail)
  }

  throw new Error('Провайдер не подтвердил симуляцию (HTTP ' + response.status + ').')
}
