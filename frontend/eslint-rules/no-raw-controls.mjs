import path from 'node:path'

const ENFORCED_PATH = /\/src\/(?:features|app)\//
const TEST_FILE = /\.test\.tsx?$/
const ALLOWED_INPUT_TYPES = new Set(['hidden', 'file'])

function toPosix(filePath) {
  return filePath.split(path.sep).join('/')
}

function getStaticStringAttr(openingElement, attrName) {
  for (const attr of openingElement.attributes) {
    if (attr.type !== 'JSXAttribute' || attr.name.type !== 'JSXIdentifier') {
      continue
    }
    if (attr.name.name !== attrName) {
      continue
    }
    if (attr.value === null) {
      return true
    }
    if (attr.value.type === 'Literal' && typeof attr.value.value === 'string') {
      return attr.value.value
    }
    if (
      attr.value.type === 'JSXExpressionContainer' &&
      attr.value.expression.type === 'Literal' &&
      typeof attr.value.expression.value === 'string'
    ) {
      return attr.value.expression.value
    }
    return null
  }
  return undefined
}

const noRawControls = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow raw interactive HTML controls outside src/components',
    },
    schema: [],
    messages: {
      rawInput:
        'Use a shared component from src/components/ (Input, TextField, DateInput, DateField, SearchInput, Checkbox, Radio) instead of raw <input>. Only type="hidden" and type="file" are allowed here.',
      rawSelect: 'Use Select or SelectField from src/components/ instead of raw <select>.',
      rawTextarea: 'Use Textarea from src/components/ instead of raw <textarea>.',
      rawButton:
        'Use Button, SubmitButton, IconButton, Chip, or UnstyledButton from src/components/ instead of raw <button>.',
      rawAnchor:
        'Use TextLink, ActionLink, ButtonLink, or NextLink instead of raw <a> (only external target="_blank" or download links may use <a>).',
    },
  },
  create(context) {
    const filename = toPosix(context.filename)
    if (!ENFORCED_PATH.test(filename) || TEST_FILE.test(filename)) {
      return {}
    }

    return {
      JSXOpeningElement(node) {
        if (node.name.type !== 'JSXIdentifier') {
          return
        }
        const tag = node.name.name

        if (tag === 'input') {
          const inputType = getStaticStringAttr(node, 'type')
          if (typeof inputType === 'string' && ALLOWED_INPUT_TYPES.has(inputType)) {
            return
          }
          context.report({ node, messageId: 'rawInput' })
          return
        }

        if (tag === 'select') {
          context.report({ node, messageId: 'rawSelect' })
          return
        }

        if (tag === 'textarea') {
          context.report({ node, messageId: 'rawTextarea' })
          return
        }

        if (tag === 'button') {
          context.report({ node, messageId: 'rawButton' })
          return
        }

        if (tag === 'a') {
          const hasDownload = getStaticStringAttr(node, 'download') !== undefined
          const target = getStaticStringAttr(node, 'target')
          if (hasDownload || target === '_blank') {
            return
          }
          context.report({ node, messageId: 'rawAnchor' })
        }
      },
    }
  },
}

export default noRawControls
