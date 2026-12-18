import { renderSiteOgImage } from '@/shared/og/renderSiteOgImage'

export const alt = 'PGD618 Studio — 以码作墨，营造一方数字器物'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OpenGraphImage() {
  return renderSiteOgImage()
}
