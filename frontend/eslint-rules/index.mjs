import featureBoundaries from './feature-boundaries.mjs'
import maxUseState from './max-use-state.mjs'
import noComments from './no-comments.mjs'
import noRawControls from './no-raw-controls.mjs'

const localPlugin = {
  meta: {
    name: 'local',
  },
  rules: {
    'no-comments': noComments,
    'feature-boundaries': featureBoundaries,
    'max-use-state': maxUseState,
    'no-raw-controls': noRawControls,
  },
}

export default localPlugin
