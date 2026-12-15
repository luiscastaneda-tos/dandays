const KILOBYTE = 1024
const MEGABYTE = KILOBYTE * 1024
const GIGABYTE = MEGABYTE * 1024

function formatAmount(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}

export function formatBytes(bytes: number): string {
  if (bytes >= GIGABYTE) {
    return `${formatAmount(bytes / GIGABYTE)} GB`
  }
  if (bytes >= MEGABYTE) {
    return `${formatAmount(bytes / MEGABYTE)} MB`
  }
  if (bytes >= KILOBYTE) {
    return `${formatAmount(bytes / KILOBYTE)} KB`
  }
  return `${String(bytes)} bytes`
}
