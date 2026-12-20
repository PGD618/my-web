import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    className,
  }: {
    href: string
    children: unknown
    className?: string
  }) =>
    createElement('a', { href, className, 'data-next-link': 'true' }, children as never),
}))

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) =>
    createElement('img', { src, alt }),
}))

import { MessageBubble } from './MessageBubble'

describe('MessageBubble 站内向导跳转卡渲染', () => {
  it('渲染前二次校验公开路由白名单，静默丢弃 /admin 与 /api 条目，并以 Next.js Link 渲染合法向导卡', () => {
    const html = renderToStaticMarkup(
      createElement(MessageBubble, {
        message: {
          role: 'assistant',
          content: '你可以先去看看随记和作品。',
          navigations: [
            { path: '/admin', label: '私密后台', reason: '绝不渲染' },
            { path: '/api/admin/memos', label: '私有接口' },
            { path: '/notes', label: '查看片羽随记', reason: '浏览最新公开随记' },
            { path: '/projects#golden-nanmu-music', label: '金丝楠音乐', reason: '直达作品锚点' },
            { path: '/about', label: '关于郭金波' },
            { path: '/experience', label: '超出第 4 条应丢弃' },
          ],
        },
        index: 1,
        isLast: true,
        isStreaming: false,
        streamStage: 'idle',
        isCopied: false,
        onCopy: () => {},
      })
    )

    expect(html).toContain('aria-label="站内向导推荐"')
    expect(html).toContain('data-next-link="true"')
    expect(html).toContain('href="/notes"')
    expect(html).toContain('查看片羽随记')
    expect(html).toContain('浏览最新公开随记')
    expect(html).toContain('href="/projects#golden-nanmu-music"')
    expect(html).toContain('href="/about"')

    expect(html).not.toContain('/admin')
    expect(html).not.toContain('私密后台')
    expect(html).not.toContain('/api/admin/memos')
    expect(html).not.toContain('超出第 4 条应丢弃')
  })

  it('流式输出未结束时不提前展示向导跳转卡，且与已展示项目详情卡同路径时自动去重', () => {
    const streamingHtml = renderToStaticMarkup(
      createElement(MessageBubble, {
        message: {
          role: 'assistant',
          content: '正在生成中…',
          navigations: [{ path: '/notes', label: '查看片羽随记' }],
        },
        index: 1,
        isLast: true,
        isStreaming: true,
        streamStage: 'streaming',
        isCopied: false,
        onCopy: () => {},
      })
    )
    expect(streamingHtml).not.toContain('aria-label="站内向导推荐"')

    const dedupedHtml = renderToStaticMarkup(
      createElement(MessageBubble, {
        message: {
          role: 'assistant',
          content: '介绍一下金丝楠音乐。',
          projectIds: ['golden-nanmu-music'],
          navigations: [
            { path: '/projects?id=golden-nanmu-music', label: '重复项目卡' },
            { path: '/notes', label: '查看片羽随记' },
          ],
        },
        index: 1,
        isLast: true,
        isStreaming: false,
        streamStage: 'idle',
        isCopied: false,
        onCopy: () => {},
      })
    )
    expect(dedupedHtml).not.toContain('重复项目卡')
    expect(dedupedHtml).toContain('href="/notes"')
    expect(dedupedHtml).toContain('href="/projects?id=golden-nanmu-music"')
  })
})
