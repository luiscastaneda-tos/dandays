import app from './app'
import { env } from './config/env'
import { logger, serializeError } from './shared/logger/logger'

app.listen(env.PORT, (error) => {
  if (error !== undefined) {
    logger.error('Server failed to start', { port: env.PORT, error: serializeError(error) })
    process.exitCode = 1
    return
  }
  logger.info('Server listening', { port: env.PORT, url: `http://localhost:${String(env.PORT)}` })
})
