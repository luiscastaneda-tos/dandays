import featureBoundaries from './feature-boundaries.mjs'
import maxUseState from './max-use-state.mjs'
import noComments from './no-comments.mjs'
import noRawControls from './no-raw-controls.mjs'
import reducerInDedicatedFile from './reducer-in-dedicated-file.mjs'

const localPlugin = {
  meta: {
    name: 'local',
  },
  rules: {
    'no-comments': noComments,
    'feature-boundaries': featureBoundaries,
    'max-use-state': maxUseState,
    'no-raw-controls': noRawControls,
    'reducer-in-dedicated-file': reducerInDedicatedFile,
  },
}

export default localPlugin
