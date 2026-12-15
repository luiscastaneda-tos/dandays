function isUseReducerCall(node) {
  if (node.callee.type === 'Identifier') {
    return node.callee.name === 'useReducer'
  }
  if (
    node.callee.type === 'MemberExpression' &&
    !node.callee.computed &&
    node.callee.object.type === 'Identifier' &&
    node.callee.object.name === 'React' &&
    node.callee.property.type === 'Identifier' &&
    node.callee.property.name === 'useReducer'
  ) {
    return true
  }
  return false
}

function isReducerModule(source) {
  return /(?:^|\/)[^/]+\.reducer(?:\.[jt]s)?$/.test(source)
}

const reducerInDedicatedFile = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Require reducers passed to useReducer to live in dedicated *.reducer.ts files',
    },
    schema: [],
    messages: {
      mustUseReducerFile:
        'Extrae el reducer a un archivo dedicado *.reducer.ts e impórtalo desde ahí en lugar de declararlo en el componente o hook.',
    },
  },
  create(context) {
    const filename = context.filename ?? ''
    if (/\.test\.[jt]sx?$/.test(filename)) {
      return {}
    }

    const importedFromReducerFiles = new Set()

    return {
      ImportDeclaration(node) {
        if (typeof node.source.value !== 'string' || !isReducerModule(node.source.value)) {
          return
        }
        for (const specifier of node.specifiers) {
          if (specifier.local?.name) {
            importedFromReducerFiles.add(specifier.local.name)
          }
        }
      },
      CallExpression(node) {
        if (!isUseReducerCall(node)) {
          return
        }
        const reducerArg = node.arguments[0]
        if (reducerArg === undefined) {
          return
        }
        if (reducerArg.type === 'Identifier' && importedFromReducerFiles.has(reducerArg.name)) {
          return
        }
        context.report({
          node: reducerArg,
          messageId: 'mustUseReducerFile',
        })
      },
    }
  },
}

export default reducerInDedicatedFile
