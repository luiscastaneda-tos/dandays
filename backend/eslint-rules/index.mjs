import moduleBoundaries from './module-boundaries.mjs'
import noComments from './no-comments.mjs'

const localPlugin = {
  meta: {
    name: 'local',
  },
  rules: {
    'no-comments': noComments,
    'module-boundaries': moduleBoundaries,
  },
}

export default localPlugin
