import { describe, expect, it } from 'vitest'
import { isSafeUrl, parseInlineTokens, parseMarkdownBlocks } from './markdown'

describe('parseMarkdownBlocks', () => {
  it('解析标题、段落、列表与围栏代码块', () => {
    const md = [
      '## 架构概览',
      '',
      '主站由两部分组成：',
      '- 前端：Next.js 16',
      '- 后端：FastAPI Agent',
      '',
      '```ts',
      'const role = "owner"',
      '```',
    ].join('\n')

    expect(parseMarkdownBlocks(md)).toEqual([
      { type: 'heading', level: 2, text: '架构概览' },
      { type: 'paragraph', text: '主站由两部分组成：' },
      { type: 'ul', items: ['前端：Next.js 16', '后端：FastAPI Agent'] },
      { type: 'code', lang: 'ts', content: 'const role = "owner"' },
    ])
  })

  it('流式输出中途遇到未闭合代码块也能安全解析', () => {
    const blocks = parseMarkdownBlocks('```python\nprint("hi")')
    expect(blocks).toEqual([{ type: 'code', lang: 'python', content: 'print("hi")' }])
  })
})

describe('parseInlineTokens & isSafeUrl', () => {
  it('解析加粗、行内代码与安全链接', () => {
    const tokens = parseInlineTokens('支持 **MemOS** 和 `SSE`，见 [主页](https://pgdream.cn)')
    expect(tokens).toEqual([
      { type: 'text', text: '支持 ' },
      { type: 'bold', text: 'MemOS' },
      { type: 'text', text: ' 和 ' },
      { type: 'code', text: 'SSE' },
      { type: 'text', text: '，见 ' },
      { type: 'link', text: '主页', href: 'https://pgdream.cn' },
    ])
  })

  it('拒绝 javascript: 等不安全链接协议、/admin 与 /api 路径及反斜杠开放跳转，降级为纯文本', () => {
    expect(isSafeUrl('javascript:alert(1)')).toBe(false)
    expect(isSafeUrl('data:text/html,<script>alert(1)</script>')).toBe(false)
    expect(isSafeUrl('//evil.example')).toBe(false)
    expect(isSafeUrl('/\\evil.example')).toBe(false)
    expect(isSafeUrl('/admin')).toBe(false)
    expect(isSafeUrl('/admin/login')).toBe(false)
    expect(isSafeUrl('/api/chat')).toBe(false)
    expect(isSafeUrl('/api/site/context')).toBe(false)
    expect(isSafeUrl('/unknown')).toBe(false)
    expect(isSafeUrl('/projects/../admin')).toBe(false)

    expect(isSafeUrl('/')).toBe(true)
    expect(isSafeUrl('/projects')).toBe(true)
    expect(isSafeUrl('/projects#golden-nanmu-music')).toBe(true)
    expect(isSafeUrl('/projects?id=golden-nanmu-music')).toBe(true)
    expect(isSafeUrl('/notes')).toBe(true)
    expect(isSafeUrl('/experience')).toBe(true)
    expect(isSafeUrl('/about')).toBe(true)
    expect(isSafeUrl('/chat')).toBe(true)

    expect(parseInlineTokens('[点我](javascript:alert(1))')).toEqual([
      { type: 'text', text: '点我' },
    ])
    expect(parseInlineTokens('[后台](/admin) 与 [随记](/notes)')).toEqual([
      { type: 'text', text: '后台' },
      { type: 'text', text: ' 与 ' },
      { type: 'link', text: '随记', href: '/notes' },
    ])
  })
})
