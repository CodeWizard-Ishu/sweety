export async function api(path, method = 'GET', body) {
  const response = await fetch('/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })
  if (response.status === 204) return
  const data = await response.json()
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/auth')) {
      window.dispatchEvent(new Event('session-expired'))
    }
    throw new Error(data.error)
  }
  return data
}
