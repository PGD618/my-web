const OPEN_AI_PET_EVENT = 'ai-pet:open'

export interface OpenAIPetDetail {
  prompt?: string
}

/**
 * 从任意客户端页面唤醒右下角「青砚」对话框，可选附带一条立即发送的开场问题。
 */
export function openAIPet(prompt?: string): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent<OpenAIPetDetail>(OPEN_AI_PET_EVENT, { detail: { prompt } }))
}

export function onOpenAIPet(listener: (detail: OpenAIPetDetail) => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const handler = (event: Event) => {
    const custom = event as CustomEvent<OpenAIPetDetail>
    listener(custom.detail ?? {})
  }
  window.addEventListener(OPEN_AI_PET_EVENT, handler)
  return () => window.removeEventListener(OPEN_AI_PET_EVENT, handler)
}
