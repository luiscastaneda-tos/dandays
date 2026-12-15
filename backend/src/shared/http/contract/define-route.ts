import type { ResponseConfig, RouteConfig } from '@asteasolutions/zod-to-openapi'
import type { RequestHandler } from 'express'
import { z } from 'zod'
import { getAccountId } from '../../auth/account-context'
import { type AuthContext, getAuth } from '../../auth/auth-context'
import { ERROR_CATALOG, type ErrorCode } from '../../errors/error-catalog'
import { parseRequestPart } from '../validate'
import { BEARER_SECURITY_SCHEME, ERROR_RESPONSE_REF } from './openapi-components'

export type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete'

export type JsonSuccessStatus = 200 | 201 | 202

type InferSchema<Schema> = Schema extends z.ZodType ? z.output<Schema> : undefined

export interface RouteInput<Params, Query, Body> {
  readonly params: Params
  readonly query: Query
  readonly body: Body
  readonly requestId: string
}

export interface AuthenticatedRouteInput {
  readonly auth: AuthContext
}

export interface AccountRouteInput {
  readonly accountId: string
}

export type RouteContext<
  ParamsSchema,
  QuerySchema,
  BodySchema,
  RequiresAuth extends boolean,
  RequiresAccount extends boolean,
> = RouteInput<InferSchema<ParamsSchema>, InferSchema<QuerySchema>, InferSchema<BodySchema>> &
  (RequiresAuth extends true ? AuthenticatedRouteInput : object) &
  (RequiresAccount extends true ? AccountRouteInput : object)

export interface RouteRequest<ParamsSchema, QuerySchema, BodySchema> {
  readonly params?: ParamsSchema
  readonly query?: QuerySchema
  readonly body?: BodySchema
}

export interface JsonRouteResponse<ResponseSchema extends z.ZodType> {
  readonly status: JsonSuccessStatus
  readonly description: string
  readonly schema: ResponseSchema
}

export interface NoContentRouteResponse {
  readonly status: 204
  readonly description: string
}

export type RouteResponse<ResponseSchema extends z.ZodType | undefined> =
  ResponseSchema extends z.ZodType ? JsonRouteResponse<ResponseSchema> : NoContentRouteResponse

type DeepReadonly<T> = T extends readonly (infer U)[]
  ? readonly DeepReadonly<U>[]
  : T extends Record<string, unknown>
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T

type RouteResult<ResponseSchema extends z.ZodType | undefined> = ResponseSchema extends z.ZodType
  ? DeepReadonly<z.input<ResponseSchema>> | Promise<DeepReadonly<z.input<ResponseSchema>>>
  : Promise<void> | undefined

export interface RouteSpec<
  ParamsSchema extends z.ZodObject | undefined,
  QuerySchema extends z.ZodObject | undefined,
  BodySchema extends z.ZodType | undefined,
  ResponseSchema extends z.ZodType | undefined,
  RequiresAuth extends boolean,
  RequiresAccount extends boolean,
> {
  readonly method: HttpMethod
  readonly path: `/${string}`
  readonly summary: string
  readonly description?: string
  readonly tags: readonly [string, ...string[]]
  readonly auth: RequiresAuth
  readonly account?: RequiresAuth extends true ? RequiresAccount : false
  readonly request?: RouteRequest<ParamsSchema, QuerySchema, BodySchema>
  readonly response: RouteResponse<ResponseSchema>
  readonly errors?: readonly ErrorCode[]
  readonly guards?: readonly RequestHandler[]
  readonly handler: (
    context: RouteContext<ParamsSchema, QuerySchema, BodySchema, RequiresAuth, RequiresAccount>,
  ) => RouteResult<ResponseSchema>
}

export interface RouteDefinition {
  readonly method: HttpMethod
  readonly path: string
  readonly requiresAuth: boolean
  readonly requiresAccount: boolean
  readonly guards: readonly RequestHandler[]
  readonly handler: RequestHandler
  readonly openApi: RouteConfig
}

const PATH_PARAMETER = /:(\w+)/g

function pathParameterNames(path: string): string[] {
  return [...path.matchAll(PATH_PARAMETER)].flatMap((match) =>
    match[1] === undefined ? [] : [match[1]],
  )
}

export function toOpenApiPath(path: string): string {
  return path.replace(PATH_PARAMETER, '{$1}')
}

function assertParamsMatchPath(
  routeName: string,
  path: string,
  params: z.ZodObject | undefined,
): void {
  const byName = (left: string, right: string): number => left.localeCompare(right)
  const fromPath = pathParameterNames(path).sort(byName)
  const fromSchema = Object.keys(params?.shape ?? {}).sort(byName)
  if (fromPath.join(',') !== fromSchema.join(',')) {
    throw new Error(
      `Route ${routeName}: the path parameters [${fromPath.join(', ')}] must match the keys of request.params [${fromSchema.join(', ')}].`,
    )
  }
}

interface DocumentedErrorsInput {
  readonly hasInput: boolean
  readonly hasBody: boolean
  readonly requiresAuth: boolean
  readonly requiresAccount: boolean
  readonly declared: readonly ErrorCode[]
}

function documentedErrorCodes(input: DocumentedErrorsInput): ErrorCode[] {
  const codes = new Set<ErrorCode>(['INTERNAL_ERROR'])
  if (input.hasInput) {
    codes.add('VALIDATION_ERROR')
  }
  if (input.hasBody) {
    codes.add('INVALID_JSON')
    codes.add('UNSUPPORTED_ENCODING')
    codes.add('PAYLOAD_TOO_LARGE')
  }
  if (input.requiresAuth) {
    codes.add('UNAUTHORIZED')
  }
  if (input.requiresAccount) {
    codes.add('ONBOARDING_REQUIRED')
  }
  for (const code of input.declared) {
    codes.add(code)
  }
  return [...codes]
}

function errorResponses(codes: readonly ErrorCode[]): RouteConfig['responses'] {
  const codesByStatus = new Map<number, ErrorCode[]>()
  for (const code of codes) {
    const status = ERROR_CATALOG[code].status
    codesByStatus.set(status, [...(codesByStatus.get(status) ?? []), code])
  }
  return Object.fromEntries(
    [...codesByStatus].map(([status, statusCodes]): [string, ResponseConfig] => [
      String(status),
      {
        description: `Error. Possible codes: ${statusCodes.join(', ')}.`,
        content: { 'application/json': { schema: ERROR_RESPONSE_REF } },
      },
    ]),
  )
}

function isJsonResponse(
  response: RouteResponse<z.ZodType | undefined>,
): response is JsonRouteResponse<z.ZodType> {
  return response.status !== 204
}

export function defineRoute<
  ParamsSchema extends z.ZodObject | undefined = undefined,
  QuerySchema extends z.ZodObject | undefined = undefined,
  BodySchema extends z.ZodType | undefined = undefined,
  ResponseSchema extends z.ZodType | undefined = undefined,
  RequiresAuth extends boolean = false,
  RequiresAccount extends boolean = false,
>(
  spec: RouteSpec<
    ParamsSchema,
    QuerySchema,
    BodySchema,
    ResponseSchema,
    RequiresAuth,
    RequiresAccount
  >,
): RouteDefinition {
  const routeName = `${spec.method.toUpperCase()} ${spec.path}`
  const params: z.ZodObject | undefined = spec.request?.params
  const query: z.ZodObject | undefined = spec.request?.query
  const body: z.ZodType | undefined = spec.request?.body
  const requiresAuth: boolean = spec.auth
  const requiresAccount: boolean = spec.account === true

  if (requiresAccount && !requiresAuth) {
    throw new Error(`Route ${routeName}: account: true requires auth: true.`)
  }

  assertParamsMatchPath(routeName, spec.path, params)

  const handle: RequestHandler = async (req, res) => {
    const input = {
      params: parseRequestPart(params, req.params, 'params'),
      query: parseRequestPart(query, req.query, 'query'),
      body: parseRequestPart(body, req.body, 'body'),
      requestId: req.requestId,
      ...(requiresAuth ? { auth: getAuth(req) } : {}),
      ...(requiresAccount ? { accountId: getAccountId(req) } : {}),
    }
    const result = await Promise.resolve(
      spec.handler(
        input as unknown as RouteContext<
          ParamsSchema,
          QuerySchema,
          BodySchema,
          RequiresAuth,
          RequiresAccount
        >,
      ),
    )
    if (!isJsonResponse(spec.response)) {
      res.status(204).end()
      return
    }
    const output = spec.response.schema.safeParse(result)
    if (!output.success) {
      throw new Error(
        `The response of ${routeName} does not match its declared schema:\n${z.prettifyError(output.error)}`,
      )
    }
    res.status(spec.response.status).json(output.data)
  }

  const successResponse: ResponseConfig = isJsonResponse(spec.response)
    ? {
        description: spec.response.description,
        content: { 'application/json': { schema: spec.response.schema } },
      }
    : { description: spec.response.description }

  const openApi: RouteConfig = {
    method: spec.method,
    path: toOpenApiPath(spec.path),
    summary: spec.summary,
    ...(spec.description === undefined ? {} : { description: spec.description }),
    tags: [...spec.tags],
    ...(requiresAuth ? { security: [{ [BEARER_SECURITY_SCHEME]: [] }] } : {}),
    request: {
      ...(params === undefined ? {} : { params }),
      ...(query === undefined ? {} : { query }),
      ...(body === undefined
        ? {}
        : { body: { required: true, content: { 'application/json': { schema: body } } } }),
    },
    responses: {
      [String(spec.response.status)]: successResponse,
      ...errorResponses(
        documentedErrorCodes({
          hasInput: params !== undefined || query !== undefined || body !== undefined,
          hasBody: body !== undefined,
          requiresAuth,
          requiresAccount,
          declared: spec.errors ?? [],
        }),
      ),
    },
  }

  return {
    method: spec.method,
    path: spec.path,
    requiresAuth,
    requiresAccount,
    guards: spec.guards ?? [],
    handler: handle,
    openApi,
  }
}
