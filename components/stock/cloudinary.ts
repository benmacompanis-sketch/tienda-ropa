// Helpers de Cloudinary para el navegador: URLs transformadas y subida directa.

export type TipoMedia = 'foto' | 'video'

function conTransformacion(url: string, t: string) {
  return url.replace('/upload/', `/upload/${t}/`)
}

function cambiarExtension(url: string, ext: string) {
  return url.replace(/\.[a-z0-9]+(\?.*)?$/i, `.${ext}`)
}

export function urlFoto(url: string, lado = 400) {
  return conTransformacion(url, `c_fill,w_${lado},h_${lado},f_auto,q_auto`)
}

export function urlFotoGrande(url: string) {
  return conTransformacion(url, 'c_limit,w_1600,h_1600,f_auto,q_auto')
}

export function urlPortadaVideo(url: string, lado = 400) {
  return cambiarExtension(conTransformacion(url, `so_0,c_fill,w_${lado},h_${lado},q_auto`), 'jpg')
}

/** MP4 (H.264) para que los videos de iPhone se vean también en Android/PC. */
export function urlVideoCompatible(url: string) {
  return cambiarExtension(conTransformacion(url, 'q_auto'), 'mp4')
}

const MB = 1024 * 1024
const MAX_VIDEO = 100 * MB
const MAX_FOTO = 10 * MB

export function tipoDeArchivo(file: File): TipoMedia {
  if (file.type.startsWith('video/')) return 'video'
  if (file.type.startsWith('image/')) return 'foto'
  return /\.(mov|mp4|m4v|webm|3gp|avi|mkv)$/i.test(file.name) ? 'video' : 'foto'
}

/** Achica fotos grandes antes de subir (más rápido con datos del celu). */
async function achicarFoto(file: File): Promise<Blob> {
  if (file.size < 1.5 * MB || !/^image\/(jpeg|png|webp)$/.test(file.type)) return file
  try {
    const bmp = await createImageBitmap(file)
    const max = 2000
    const escala = Math.min(1, max / Math.max(bmp.width, bmp.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bmp.width * escala)
    canvas.height = Math.round(bmp.height * escala)
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
    bmp.close()
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.85))
    return blob && blob.size < file.size ? blob : file
  } catch {
    return file
  }
}

type Firma = { cloudName: string; apiKey: string; timestamp: number; folder: string; signature: string }

export async function subirArchivo(
  file: File,
  clave: string,
  onProgreso: (pct: number) => void
): Promise<{ url: string; tipo: TipoMedia }> {
  const tipo = tipoDeArchivo(file)
  if (tipo === 'video' && file.size > MAX_VIDEO) {
    throw new Error(`"${file.name}" pesa ${Math.round(file.size / MB)} MB. El máximo para videos es 100 MB.`)
  }
  const contenido = tipo === 'foto' ? await achicarFoto(file) : file
  if (tipo === 'foto' && contenido.size > MAX_FOTO) {
    throw new Error(`"${file.name}" pesa ${Math.round(contenido.size / MB)} MB. El máximo para fotos es 10 MB.`)
  }

  const resFirma = await fetch('/api/stock/firma', { method: 'POST', headers: { 'x-stock-clave': clave } })
  const firma = (await resFirma.json().catch(() => ({}))) as Firma & { error?: string }
  if (!resFirma.ok) throw new Error(firma.error ?? 'No se pudo preparar la subida')

  const form = new FormData()
  form.append('file', contenido, file.name)
  form.append('api_key', firma.apiKey)
  form.append('timestamp', String(firma.timestamp))
  form.append('folder', firma.folder)
  form.append('signature', firma.signature)

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${firma.cloudName}/auto/upload`)
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgreso(Math.round((e.loaded / e.total) * 100))
    xhr.onload = () => {
      try {
        const r = JSON.parse(xhr.responseText)
        if (xhr.status >= 200 && xhr.status < 300 && r.secure_url) {
          resolve({ url: r.secure_url, tipo: r.resource_type === 'video' ? 'video' : 'foto' })
        } else {
          reject(new Error(r.error?.message ? `Cloudinary: ${r.error.message}` : 'No se pudo subir el archivo'))
        }
      } catch {
        reject(new Error('No se pudo subir el archivo'))
      }
    }
    xhr.onerror = () => reject(new Error('Se cortó la conexión subiendo el archivo'))
    xhr.send(form)
  })
}
