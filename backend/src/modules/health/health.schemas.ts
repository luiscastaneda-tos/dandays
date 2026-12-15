import { z } from 'zod'

export const healthStatusSchema = z
  .object({
    status: z.literal('ok'),
  })
  .meta({ description: 'The API is running.' })
