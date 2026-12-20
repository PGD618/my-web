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

import { MarkdownContent } from './MarkdownContent'

describe('MarkdownContent 站内/外链渲染', () => {
  it('合法站内相对链接走 Next.js Link（无 target=_blank），外链保持 target=_blank 与 noopener noreferrer', () => {
    const html = renderToStaticMarkup(
      createElement(MarkdownContent, {
        content:
          '先看 [作品锚点](/projects#golden-nanmu-music) 或 [随记](/notes)，外链见 [GitHub](https://github.com/PGD618)。',
      })
    )

    expect(html).toContain('data-next-link="true"')
    expect(html).toContain('href="/projects#golden-nanmu-music"')
    expect(html).toContain('href="/notes"')
    expect(html).not.toMatch(/href="\/notes"[^>]*target="_blank"/)
    expect(html).toContain(
      'href="https://github.com/PGD618" target="_blank" rel="noopener noreferrer"'
    )
  })

  it('指向 /admin、/api 或未知路径的站内链接自动降级为纯文本，不渲染为可点击链接', () => {
    const html = renderToStaticMarkup(
      createElement(MarkdownContent, {
        content: '拦截 [后台](/admin) [登录](/admin/login) [接口](/api/chat) [未知](/secret)',
      })
    )

    expect(html).not.toContain('<a ')
    expect(html).toContain('后台')
    expect(html).toContain('登录')
    expect(html).toContain('接口')
    expect(html).toContain('未知')
  })
})
