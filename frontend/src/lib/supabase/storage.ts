import { createSupabaseBrowserClient } from '@/lib/supabase/client'

export async function uploadFileToSignedUrl(
  bucket: string,
  path: string,
  token: string,
  file: File,
): Promise<boolean> {
  const supabase = createSupabaseBrowserClient()
  const { error } = await supabase.storage
    .from(bucket)
    .uploadToSignedUrl(path, token, file, { contentType: file.type })
  return error === null
}
