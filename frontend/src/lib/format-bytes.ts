const KILOBYTE = 1024
const MEGABYTE = KILOBYTE * 1024
const GIGABYTE = MEGABYTE * 1024

function formatDecimal(value: number): string {
  return value.toFixed(1).replace(/\.0$/, '')
}

export function formatStorageBytes(bytes: number): string {
  if (bytes <= 0) {
    return '0 MB'
  }
  if (bytes >= GIGABYTE) {
    return `${formatDecimal(bytes / GIGABYTE)} GB`
  }
  if (bytes >= MEGABYTE) {
    return `${formatDecimal(bytes / MEGABYTE)} MB`
  }
  return `${String(Math.max(1, Math.round(bytes / KILOBYTE)))} KB`
}
