import type { AuthContext } from '../shared/auth/auth-context'

declare global {
  namespace Express {
    interface Request {
      requestId: string
      auth?: AuthContext
      accountId?: string
    }
  }
}
