import path from 'node:path'

const SOURCE_FILE_MODULE = /\/src\/modules\/([^/]+)\//
const IMPORTED_MODULE = /\/src\/modules\/([^/]+)(?:\/(.*))?$/
const CODE_EXTENSION = /\.(?:ts|js|mts|cts|mjs|cjs)$/

function toPosix(filePath) {
  return filePath.split(path.sep).join('/')
}

function moduleOfFile(filePath) {
  const match = SOURCE_FILE_MODULE.exec(toPosix(filePath))
  return match === null ? null : match[1]
}

function isTypeOnlyImport(node) {
  if (node.importKind === 'type') {
    return true
  }
  return (
    node.specifiers.length > 0 &&
    node.specifiers.every(
      (specifier) => specifier.type === 'ImportSpecifier' && specifier.importKind === 'type',
    )
  )
}

function isTypeOnlyExport(node) {
  if (node.exportKind === 'type') {
    return true
  }
  return (
    node.specifiers.length > 0 &&
    node.specifiers.every((specifier) => specifier.exportKind === 'type')
  )
}

const moduleBoundaries = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Forbid a module from importing another module, except type-only imports of <module>.service',
    },
    schema: [],
    messages: {
      crossModule:
        "Module '{{from}}' cannot import '{{target}}' from module '{{to}}'. Only 'src/modules/{{to}}/{{to}}.service' is public, and only with 'import type': declare the service as a parameter of create<Module>Module and wire the instance in app.ts.",
      valueImport:
        "Module '{{from}}' imports '{{target}}' as a value. Use 'import type' for the service of module '{{to}}' and receive the instance through create<Module>Module; app.ts wires it.",
      dynamicImport:
        "Module '{{from}}' cannot load '{{target}}' from module '{{to}}' with import(). Receive the service of module '{{to}}' through create<Module>Module; app.ts wires it.",
    },
  },
  create(context) {
    const currentModule = moduleOfFile(context.filename)
    if (currentModule === null) {
      return {}
    }
    const directory = path.dirname(context.filename)

    function check(node, source, kind) {
      if (typeof source !== 'string' || !source.startsWith('.')) {
        return
      }
      const resolved = toPosix(path.resolve(directory, source))
      const match = IMPORTED_MODULE.exec(resolved)
      if (match === null) {
        return
      }
      const targetModule = match[1]
      if (targetModule === currentModule) {
        return
      }
      const data = { from: currentModule, to: targetModule, target: source }
      if (kind === 'dynamic') {
        context.report({ node, messageId: 'dynamicImport', data })
        return
      }
      const inner = (match[2] ?? '').replace(CODE_EXTENSION, '')
      if (inner !== `${targetModule}.service`) {
        context.report({ node, messageId: 'crossModule', data })
        return
      }
      if (kind === 'value') {
        context.report({ node, messageId: 'valueImport', data })
      }
    }

    return {
      ImportDeclaration(node) {
        check(node, node.source.value, isTypeOnlyImport(node) ? 'type' : 'value')
      },
      ExportNamedDeclaration(node) {
        if (node.source) {
          check(node, node.source.value, isTypeOnlyExport(node) ? 'type' : 'value')
        }
      },
      ExportAllDeclaration(node) {
        check(node, node.source.value, node.exportKind === 'type' ? 'type' : 'value')
      },
      ImportExpression(node) {
        if (node.source.type === 'Literal') {
          check(node, node.source.value, 'dynamic')
        }
      },
      TSImportEqualsDeclaration(node) {
        if (node.moduleReference.type === 'TSExternalModuleReference') {
          check(
            node,
            node.moduleReference.expression.value,
            node.importKind === 'type' ? 'type' : 'value',
          )
        }
      },
      TSImportType(node) {
        if (node.argument.type === 'TSLiteralType' && node.argument.literal.type === 'Literal') {
          check(node, node.argument.literal.value, 'type')
        }
      },
    }
  },
}

export default moduleBoundaries
