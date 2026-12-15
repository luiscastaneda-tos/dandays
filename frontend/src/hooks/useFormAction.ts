'use client'

import { startTransition, useActionState, useRef, type FormEvent } from 'react'
import {
  failure,
  type ActionResult,
  type FieldErrors,
  type FormActionState,
} from '@/lib/action-result'
import { appCopy } from '@/lib/app-copy'
import { useToast } from '@/providers/ToastProvider'

export type FormAction<T> = (
  previous: FormActionState<T>,
  formData: FormData,
) => Promise<ActionResult<T>>

type FormActionOptions = {
  successMessage?: string
}

function hasFieldErrors(fieldErrors: FieldErrors | undefined): boolean {
  return fieldErrors !== undefined && Object.keys(fieldErrors).length > 0
}

function isNextNavigationError(error: unknown): boolean {
  if (!(error instanceof Error) || !('digest' in error)) {
    return false
  }
  const digest = (error as { digest?: unknown }).digest
  return (
    typeof digest === 'string' &&
    (digest.startsWith('NEXT_REDIRECT') || digest.startsWith('NEXT_NOT_FOUND'))
  )
}

function focusFirstInvalid(form: HTMLFormElement | null) {
  if (form === null) {
    return
  }
  window.requestAnimationFrame(() => {
    const invalid = form.querySelector<HTMLElement>('[aria-invalid="true"]')
    invalid?.focus()
  })
}

export function useFormAction<T>(action: FormAction<T>, options: FormActionOptions = {}) {
  const toast = useToast()
  const formRef = useRef<HTMLFormElement | null>(null)
  const { successMessage } = options

  const [state, dispatch, pending] = useActionState(
    async (previous: FormActionState<T>, formData: FormData): Promise<FormActionState<T>> => {
      let result: ActionResult<T>
      try {
        result = await action(previous, formData)
      } catch (error: unknown) {
        if (isNextNavigationError(error)) {
          throw error
        }
        toast.error(appCopy.errors.unexpected)
        return failure(appCopy.errors.unexpected)
      }

      if (!result.ok) {
        if (hasFieldErrors(result.error.fieldErrors)) {
          focusFirstInvalid(formRef.current)
        } else {
          toast.error(result.error.message)
        }
      }
      if (result.ok && successMessage !== undefined) {
        toast.success(successMessage)
      }
      return result
    },
    null,
  )

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) {
      return
    }
    formRef.current = event.currentTarget
    const submitter = event.nativeEvent instanceof SubmitEvent ? event.nativeEvent.submitter : null
    const formData = new FormData(event.currentTarget, submitter)
    startTransition(() => {
      dispatch(formData)
    })
  }

  return { state, pending, submit }
}
