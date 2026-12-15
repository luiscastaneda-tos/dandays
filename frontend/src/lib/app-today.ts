import 'server-only'
import { io } from 'next/cache'
import { APP_TIME_ZONE, calendarTodayIn, type AppToday } from '@/lib/today'

export async function getAppToday(): Promise<AppToday> {
  await io()
  return calendarTodayIn(new Date(), APP_TIME_ZONE)
}
