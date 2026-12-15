const noComments = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow every comment in source files',
    },
    schema: [],
    messages: {
      noComments:
        'Comments are not allowed. Express the intent with names, types and tests; put explanations in docs/.',
    },
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (comment.type !== 'Shebang') {
            context.report({ loc: comment.loc, messageId: 'noComments' })
          }
        }
      },
    }
  },
}

export default noComments
