import { Button, type ButtonProps } from '@/components/atoms/Button'

type SubmitButtonProps = Omit<ButtonProps, 'type' | 'loading'> & {
  pending: boolean
}

export function SubmitButton({ pending, ...props }: SubmitButtonProps) {
  return <Button type="submit" loading={pending} {...props} />
}
