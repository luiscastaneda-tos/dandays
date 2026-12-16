import 'server-only'
import { io } from 'next/cache'
import { cookies } from 'next/headers'
import { calendarTodayIn, resolveTimeZone, TIMEZONE_COOKIE_NAME, type AppToday } from '@/lib/today'

export async function getAppToday(): Promise<AppToday> {
  await io()
  const cookieStore = await cookies()
  const timeZone = resolveTimeZone(cookieStore.get(TIMEZONE_COOKIE_NAME)?.value)
  return calendarTodayIn(new Date(), timeZone)
}
