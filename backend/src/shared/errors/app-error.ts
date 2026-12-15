import {
  ERROR_CATALOG,
  type ErrorArgs,
  type ErrorCode,
  type ErrorDefinition,
  type ErrorParams,
  type ErrorStatus,
} from './error-catalog'

function definitionOf<Code extends ErrorCode>(code: Code): ErrorDefinition<ErrorParams<Code>> {
  return ERROR_CATALOG[code] as unknown as ErrorDefinition<ErrorParams<Code>>
}

export class AppError<Code extends ErrorCode = ErrorCode> extends Error {
  readonly code: Code
  readonly status: ErrorStatus
  readonly details: unknown

  constructor(code: Code, ...args: ErrorArgs<Code>) {
    const definition = definitionOf(code)
    const [params] = args as unknown as [ErrorParams<Code>]
    super(definition.message(params))
    this.name = 'AppError'
    this.code = code
    this.status = definition.status
    this.details = definition.details?.(params)
  }
}
