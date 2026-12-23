import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'
import localPlugin from './eslint-rules/index.mjs'

const reactLegacyApiPaths = [
  {
    name: 'react',
    importNames: ['useContext'],
    message: 'React 19: read a context with use(Context) instead of useContext.',
  },
  {
    name: 'react',
    importNames: ['forwardRef'],
    message: 'React 19: ref is a regular prop. Do not use forwardRef.',
  },
]

const reactLegacyApiProperties = [
  {
    object: 'React',
    property: 'useContext',
    message: 'React 19: read a context with use(Context) instead of useContext.',
  },
  {
    object: 'React',
    property: 'forwardRef',
    message: 'React 19: ref is a regular prop. Do not use forwardRef.',
  },
]

const restrictedSyntaxRules = [
  {
    selector: 'ExportAllDeclaration',
    message: 'No barrel files: import directly from the file that declares the value.',
  },
  {
    selector: 'ExportNamedDeclaration[source]',
    message: 'No re-exports: import directly from the file that declares the value.',
  },
  {
    selector:
      'JSXOpeningElement[name.name=/Context$/] JSXAttribute[name.name="value"] > JSXExpressionContainer > ObjectExpression',
    message:
      'Memoiza el value del Context con useMemo para evitar re-renders y reinicios de useEffect en consumidores.',
  },
  {
    selector:
      'JSXOpeningElement[name.property.name="Provider"] JSXAttribute[name.name="value"] > JSXExpressionContainer > ObjectExpression',
    message:
      'Memoiza el value del Context con useMemo para evitar re-renders y reinicios de useEffect en consumidores.',
  },
  {
    selector: 'CallExpression[callee.name="useEffect"][arguments.length=1]',
    message:
      'useEffect sin arreglo de dependencias corre en cada render. Especifica sus dependencias explícitas.',
  },
  {
    selector: 'JSXElement > JSXExpressionContainer > LogicalExpression[operator="&&"]',
    message:
      'Usa ternario explícito (condición ? <Elemento /> : null) en JSX en lugar de && para evitar renderizar 0 o cadenas vacías.',
  },
  {
    selector: 'JSXFragment > JSXExpressionContainer > LogicalExpression[operator="&&"]',
    message:
      'Usa ternario explícito (condición ? <Elemento /> : null) en JSX en lugar de && para evitar renderizar 0 o cadenas vacías.',
  },
]

const openapiFetchPattern = {
  regex: '^openapi-fetch(?:/.*)?$',
  message:
    'Only src/lib/api/ may import openapi-fetch. Use createApiClient or requireAuthenticatedApi instead.',
}

const supabaseSsrPattern = {
  regex: '^@supabase/ssr(?:/.*)?$',
  message:
    'Only src/lib/supabase/ may import @supabase/ssr. Use the helpers in src/lib/supabase/ instead.',
}

const supabaseJsPattern = {
  regex: '^@supabase/supabase-js(?:/.*)?$',
  allowTypeImports: true,
  message:
    'Only src/lib/supabase/ may import @supabase/supabase-js values. Use the helpers in src/lib/supabase/ instead.',
}

const supabaseBrowserClientPattern = {
  regex: '(?:^@/|/)lib/supabase/client$',
  message:
    'Only src/lib/supabase/ and AuthStateListener may import the browser Supabase client. Run auth operations in Server Actions instead.',
}

const sdkBoundaryPatterns = [
  openapiFetchPattern,
  supabaseSsrPattern,
  supabaseJsPattern,
  supabaseBrowserClientPattern,
]

const componentPatterns = [
  {
    regex: '(?:^@/|/)(?:features|providers)(?:/|$)',
    message:
      'src/components is domain-neutral: it cannot import from features or providers. Receive data and callbacks through props instead.',
  },
  {
    regex: '(?:^@/|/)hooks/(?!useDismissibleLayer(?:/|$))',
    message:
      'src/components is domain-neutral: only hooks/useDismissibleLayer is allowed here. Receive state and callbacks through props instead.',
  },
  {
    regex: '(?:^@/|/)lib/(?!initials(?:/|$))',
    message:
      'src/components is domain-neutral: only lib/initials is allowed here. Receive copy, routes, and formatted data through props instead.',
  },
]

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores(['.next/**', 'out/**', 'build/**', 'next-env.d.ts', 'src/lib/api/schema.d.ts']),
  {
    linterOptions: {
      noInlineConfig: true,
      reportUnusedDisableDirectives: 'error',
    },
    plugins: {
      local: localPlugin,
    },
    rules: {
      'local/no-comments': 'error',
      'local/feature-boundaries': 'error',
      'local/max-use-state': ['error', { max: 3 }],
      'local/no-raw-controls': 'error',
      'local/reducer-in-dedicated-file': 'error',
      'no-restricted-imports': ['error', { paths: reactLegacyApiPaths }],
      'no-restricted-properties': ['error', ...reactLegacyApiProperties],
      'no-restricted-syntax': ['error', ...restrictedSyntaxRules],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/no-unused-expressions': 'error',
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: reactLegacyApiPaths, patterns: sdkBoundaryPatterns },
      ],
    },
  },
  {
    files: ['src/lib/api/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: reactLegacyApiPaths,
          patterns: [supabaseSsrPattern, supabaseJsPattern, supabaseBrowserClientPattern],
        },
      ],
    },
  },
  {
    files: ['src/lib/supabase/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: reactLegacyApiPaths, patterns: [openapiFetchPattern] },
      ],
    },
  },
  {
    files: ['src/providers/AuthStateListener.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: reactLegacyApiPaths,
          patterns: [openapiFetchPattern, supabaseSsrPattern, supabaseJsPattern],
        },
      ],
    },
  },
  {
    files: ['src/components/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: reactLegacyApiPaths,
          patterns: [...sdkBoundaryPatterns, ...componentPatterns],
        },
      ],
    },
  },
  {
    files: ['src/features/**/*.{ts,tsx}', 'src/app/**/*.{ts,tsx}'],
    ignores: [
      '**/*.test.{ts,tsx}',
      '**/PersonsNetworkCanvas.tsx',
      '**/PersonRelationsGraph.tsx',
      '**/CoverArt.tsx',
    ],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...restrictedSyntaxRules,
        {
          selector: 'JSXOpeningElement[name.name="svg"]',
          message:
            'Los íconos SVG deben vivir en src/components/atoms/icons.tsx; impórtalos desde @/components/atoms/icons en lugar de declarar <svg> en features/ o app/.',
        },
      ],
    },
  },
])
