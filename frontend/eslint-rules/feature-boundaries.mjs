import path from 'node:path'

const FEATURE_OF_PATH = /\/src\/features\/([^/]+)(?:\/|$)/

function toPosix(filePath) {
  return filePath.split(path.sep).join('/')
}

function featureOf(filePath) {
  const match = FEATURE_OF_PATH.exec(filePath)
  return match === null ? null : (match[1] ?? null)
}

function resolveSource(filename, source) {
  if (source.startsWith('@/')) {
    const srcIndex = filename.lastIndexOf('/src/')
    return srcIndex === -1 ? null : `${filename.slice(0, srcIndex)}/src/${source.slice(2)}`
  }
  if (source.startsWith('.')) {
    return toPosix(path.resolve(path.dirname(filename), source))
  }
  return null
}

const featureBoundaries = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Forbid a feature from importing another feature',
    },
    schema: [],
    messages: {
      crossFeature:
        "Feature '{{from}}' cannot import '{{target}}' from feature '{{to}}'. Move what both need to src/components or src/lib, or compose both features from a page in src/app.",
    },
  },
  create(context) {
    const filename = toPosix(context.filename)
    const currentFeature = featureOf(filename)
    if (currentFeature === null) {
      return {}
    }

    function check(node, source) {
      if (typeof source !== 'string') {
        return
      }
      const resolved = resolveSource(filename, source)
      if (resolved === null) {
        return
      }
      const targetFeature = featureOf(resolved)
      if (targetFeature === null || targetFeature === currentFeature) {
        return
      }
      context.report({
        node,
        messageId: 'crossFeature',
        data: { from: currentFeature, to: targetFeature, target: source },
      })
    }

    return {
      ImportDeclaration(node) {
        check(node, node.source.value)
      },
      ExportNamedDeclaration(node) {
        if (node.source) {
          check(node, node.source.value)
        }
      },
      ExportAllDeclaration(node) {
        check(node, node.source.value)
      },
      ImportExpression(node) {
        if (node.source.type === 'Literal') {
          check(node, node.source.value)
        }
      },
    }
  },
}

export default featureBoundaries
