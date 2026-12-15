export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

export interface LogContext {
  readonly requestId?: string
  readonly [key: string]: unknown
}

export interface SerializedError {
  readonly name: string
  readonly message: string
  readonly stack?: string
  readonly cause?: SerializedError
}

export function serializeError(error: unknown): SerializedError {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      ...(error.stack === undefined ? {} : { stack: error.stack }),
      ...(error.cause === undefined ? {} : { cause: serializeError(error.cause) }),
    }
  }
  return { name: 'NonError', message: String(error) }
}

function toLine(level: LogLevel, message: string, context: LogContext): string {
  const { requestId, ...rest } = context
  const timestamp = new Date().toISOString()
  const entry = {
    level,
    message,
    ...(requestId === undefined ? {} : { requestId }),
    ...(Object.keys(rest).length === 0 ? {} : { context: rest }),
    timestamp,
  }
  try {
    return JSON.stringify(entry)
  } catch {
    return JSON.stringify({ level, message, requestId, context: 'unserializable', timestamp })
  }
}

function write(level: LogLevel, message: string, context: LogContext = {}): void {
  const line = toLine(level, message, context)
  switch (level) {
    case 'debug':
      console.debug(line)
      return
    case 'info':
      console.info(line)
      return
    case 'warn':
      console.warn(line)
      return
    case 'error':
      console.error(line)
      return
  }
}

export const logger = {
  debug: (message: string, context?: LogContext): void => {
    write('debug', message, context)
  },
  info: (message: string, context?: LogContext): void => {
    write('info', message, context)
  },
  warn: (message: string, context?: LogContext): void => {
    write('warn', message, context)
  },
  error: (message: string, context?: LogContext): void => {
    write('error', message, context)
  },
}
