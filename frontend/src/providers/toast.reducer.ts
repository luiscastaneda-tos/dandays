import type { ToastItem } from '@/components/organisms/ToastViewport'

export type ToastAction = { type: 'show'; toast: ToastItem } | { type: 'dismiss'; id: string }

export function toastReducer(state: ToastItem[], action: ToastAction): ToastItem[] {
  switch (action.type) {
    case 'show':
      return [...state, action.toast]
    case 'dismiss':
      return state.filter((toast) => toast.id !== action.id)
  }
}
