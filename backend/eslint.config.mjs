import js from '@eslint/js'
import eslintConfigPrettier from 'eslint-config-prettier/flat'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import localPlugin from './eslint-rules/index.mjs'

const TIMER_MESSAGE =
  'Avoid timers: on Vercel serverless the function can be frozen or killed as soon as the response is sent, so the timer may never fire. Do the work within the request instead. Only files in src/shared/time/ may use timers, for a reviewed and justified case.'

const TIMER_NAMES = ['setTimeout', 'setInterval', 'setImmediate']
const TIMER_MODULES = ['timers', 'node:timers', 'timers/promises', 'node:timers/promises']

const timerGlobals = TIMER_NAMES.map((name) => ({ name, message: TIMER_MESSAGE }))

const timerProperties = ['globalThis', 'global'].flatMap((object) =>
  TIMER_NAMES.map((property) => ({ object, property, message: TIMER_MESSAGE })),
)

const timerImportPaths = TIMER_MODULES.map((name) => ({ name, message: TIMER_MESSAGE }))

const dbDriverPattern = {
  regex: '^(?:@prisma/client|@prisma/adapter-pg|pg)(?:/.*)?$',
  message:
    'Only src/infra and src/modules/<module>/repositories/ may touch a database driver. Declare what you need in <module>.repository.ts (an interface), implement it in repositories/, and inject it through the constructor in <module>.module.ts.',
}

const supabasePattern = {
  regex: '^@supabase/supabase-js(?:/.*)?$',
  message:
    'Only src/infra may import @supabase/supabase-js. Depend on an interface in src/shared/ (such as FileStorage or AuthVerifier) and inject it through the constructor.',
}

const stripePattern = {
  regex: '^stripe(?:/.*)?$',
  message:
    'Only src/infra may import stripe. Depend on PaymentGateway (src/shared/billing/payment-gateway) and inject it through the constructor.',
}

const layerPatterns = [
  dbDriverPattern,
  supabasePattern,
  stripePattern,
  {
    regex: '(?:^|/)generated(?:/|$)',
    message:
      'Generated Prisma code is infrastructure: only repositories/ and src/infra may use it. Depend on the repository interface (<module>.repository.ts) instead.',
  },
  {
    regex: '(?:^|/)infra(?:/|$)',
    message:
      'src/infra holds the database clients and is wired only in app.ts and <module>.module.ts. Receive the dependency through the constructor instead.',
  },
  {
    regex: '(?:^|/)repositories(?:/|$)',
    message:
      'Concrete repositories are chosen in <module>.module.ts. Import the interface from <module>.repository.ts instead.',
  },
]

const EXPRESS_REGEX = '^(?:express|express-serve-static-core)(?:/.*)?$'

const serviceExpressPattern = {
  regex: EXPRESS_REGEX,
  message:
    'Services must not know about HTTP. The controller receives the validated input from defineRoute and passes plain values to the service; throw AppError from src/shared/errors for expected failures.',
}

const moduleExpressPattern = {
  regex: EXPRESS_REGEX,
  message:
    'Modules do not use Express directly. Declare each endpoint with defineRoute (src/shared/http/contract/define-route): it validates the input, types the handler and documents the route in OpenAPI.',
}

const manualValidationPattern = {
  regex: '(?:^|/)shared/http/validate$',
  message:
    'Request input is validated by defineRoute. Declare request.params, request.query and request.body schemas in the route instead of validating by hand.',
}

const serviceSchemasPattern = {
  regex: '\\.schemas$',
  message:
    'Services describe the domain and must not depend on the HTTP contract. Declare the domain types in the service; the controller maps them to the response schemas.',
}

const expressRouterPath = {
  name: 'express',
  importNames: ['default', 'Router'],
  message:
    'Do not create Express apps or routers. Declare endpoints with defineRoute (src/shared/http/contract/define-route) and return them from <module>.routes.ts; only src/shared/http and src/app.ts mount routes.',
}

const openApiProperty = {
  property: 'openapi',
  message:
    "Do not call .openapi(): it depends on a global Zod patch. Use Zod's .meta({ description, example }) to document a schema.",
}

export default defineConfig(
  globalIgnores(['dist/', 'node_modules/', 'src/generated/']),
  {
    linterOptions: {
      noInlineConfig: true,
      reportUnusedDisableDirectives: 'error',
    },
  },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      globals: globals.node,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      local: localPlugin,
    },
    rules: {
      'local/no-comments': 'error',
      'local/module-boundaries': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      '@typescript-eslint/ban-ts-comment': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      'no-restricted-globals': ['error', ...timerGlobals],
      'no-restricted-properties': ['error', ...timerProperties, openApiProperty],
      'no-restricted-imports': [
        'error',
        { paths: [...timerImportPaths, expressRouterPath], patterns: [manualValidationPattern] },
      ],
    },
  },
  {
    files: ['**/*.mjs'],
    extends: [tseslint.configs.disableTypeChecked],
  },
  {
    files: ['src/shared/**'],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [...timerImportPaths, expressRouterPath],
          patterns: [...layerPatterns, manualValidationPattern],
        },
      ],
    },
  },
  {
    files: ['src/modules/**'],
    ignores: ['src/modules/*/repositories/**', 'src/modules/*/*.module.ts', '**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: timerImportPaths,
          patterns: [...layerPatterns, moduleExpressPattern, manualValidationPattern],
        },
      ],
    },
  },
  {
    files: ['src/modules/*/repositories/**'],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: timerImportPaths,
          patterns: [supabasePattern, stripePattern, moduleExpressPattern, manualValidationPattern],
        },
      ],
    },
  },
  {
    files: ['src/modules/*/*.module.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: timerImportPaths,
          patterns: [
            dbDriverPattern,
            supabasePattern,
            stripePattern,
            moduleExpressPattern,
            manualValidationPattern,
          ],
        },
      ],
    },
  },
  {
    files: [
      'src/modules/*/*.service.ts',
      'src/modules/*/*.presenter.ts',
      'src/modules/*/*.types.ts',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: timerImportPaths,
          patterns: [
            ...layerPatterns,
            serviceExpressPattern,
            serviceSchemasPattern,
            manualValidationPattern,
          ],
        },
      ],
    },
  },
  {
    files: ['src/shared/http/**'],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-imports': ['error', { paths: timerImportPaths, patterns: [...layerPatterns] }],
    },
  },
  {
    files: ['src/app.ts'],
    rules: {
      'no-restricted-imports': ['error', { paths: timerImportPaths }],
    },
  },
  {
    files: ['src/shared/time/**'],
    rules: {
      'no-restricted-globals': 'off',
      'no-restricted-properties': ['error', openApiProperty],
      'no-restricted-imports': [
        'error',
        {
          paths: [expressRouterPath],
          patterns: [...layerPatterns, manualValidationPattern],
        },
      ],
    },
  },
  eslintConfigPrettier,
)
