// A temporary network/5xx failure is not proof a public product or seller is gone.
// Use only an explicit 404/410 response to mark a public page as missing.
export function isConfirmedNotFound(error) {
  const status = error && typeof error === 'object'
    ? Number(error.status ?? error.statusCode)
    : Number.NaN
  return status === 404 || status === 410
}
