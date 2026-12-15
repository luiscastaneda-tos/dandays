export function FieldError({ id, message }: { id: string; message: string | undefined }) {
  return message === undefined ? null : (
    <p id={id} className="text-[13px] font-medium text-danger">
      {message}
    </p>
  )
}
