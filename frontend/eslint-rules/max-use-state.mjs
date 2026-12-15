const DEFAULT_MAX_STATES = 3

function isUseStateCall(node) {
  if (node.callee.type === 'Identifier') {
    return node.callee.name === 'useState'
  }
  if (
    node.callee.type === 'MemberExpression' &&
    !node.callee.computed &&
    node.callee.object.type === 'Identifier' &&
    node.callee.object.name === 'React' &&
    node.callee.property.type === 'Identifier' &&
    node.callee.property.name === 'useState'
  ) {
    return true
  }
  return false
}

const maxUseState = {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Limit the number of useState calls per component or hook',
    },
    schema: [
      {
        type: 'object',
        properties: {
          max: { type: 'integer', minimum: 1 },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      tooManyStates:
        'Si hay más de {{max}} estados en un mismo componente o hook (tiene {{count}}), por favor usa useReducer o divide la responsabilidad.',
    },
  },
  create(context) {
    const max = context.options[0]?.max ?? DEFAULT_MAX_STATES
    const scopeStack = []

    function enterFunction() {
      scopeStack.push({ calls: [] })
    }

    function exitFunction() {
      const current = scopeStack.pop()
      if (current === undefined || current.calls.length <= max) {
        return
      }
      const total = current.calls.length
      for (const callNode of current.calls.slice(max)) {
        context.report({
          node: callNode,
          messageId: 'tooManyStates',
          data: { max: String(max), count: String(total) },
        })
      }
    }

    return {
      FunctionDeclaration: enterFunction,
      'FunctionDeclaration:exit': exitFunction,
      FunctionExpression: enterFunction,
      'FunctionExpression:exit': exitFunction,
      ArrowFunctionExpression: enterFunction,
      'ArrowFunctionExpression:exit': exitFunction,
      CallExpression(node) {
        const current = scopeStack.at(-1)
        if (current !== undefined && isUseStateCall(node)) {
          current.calls.push(node)
        }
      },
    }
  },
}

export default maxUseState
