export class RedirectSignal extends Error {
  readonly digest: string
  readonly url: string

  constructor(url: string) {
    super(`NEXT_REDIRECT:${url}`)
    this.url = url
    this.digest = `NEXT_REDIRECT;replace;${url};307;`
  }
}

export function mockRedirect(url: string): never {
  throw new RedirectSignal(url)
}

export async function expectRedirect(run: () => Promise<unknown>, expectedUrl: string) {
  let caught: unknown
  try {
    await run()
  } catch (error: unknown) {
    caught = error
  }
  if (!(caught instanceof RedirectSignal)) {
    throw new Error(`Expected redirect to "${expectedUrl}", but received: ${String(caught)}`)
  }
  if (caught.url !== expectedUrl) {
    throw new Error(`Expected redirect to "${expectedUrl}", got "${caught.url}"`)
  }
}
