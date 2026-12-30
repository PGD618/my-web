import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}))

vi.mock('@/shared/auth/OwnerSessionProvider', () => ({
  useOwnerSession: () => ({ isOwner: true, setIsOwner: vi.fn() }),
}))

import {
  MailWidget,
  formatMailAppHost,
  sanitizeMailAppUrl,
} from './MailWidget'
import type { AdminMailResponse } from '@/features/admin/types'

const SAMPLE_DATA: AdminMailResponse = {
  configured: true,
  mailAppUrl: 'https://mail.pgdream.cn',
  summary: {
    generatedAt: '2026-12-21T02:30:00Z',
    accounts: {
      total: 3,
      connected: 3,
      error: 0,
      providers: ['gmail', 'qq', '163'],
    },
    inbox: {
      unreadTotal: 12,
      unreadImportant: 4,
      todayReceived: 19,
    },
    shield: {
      activeRules: 8,
      blockedToday: 6,
      blocked7d: 37,
      unsubscribedTotal: 9,
      noisySendersCount: 2,
    },
    latestHighlights: [
      {
        id: 'm1',
        provider: 'gmail',
        senderName: 'GitHub',
        subject: 'PR #42 merged',
        receivedAt: '2026-12-21T02:15:00Z',
        isUnread: true,
      },
      {
        id: 'm2',
        provider: 'qq',
        senderName: '阿里云',
        subject: '域名续费提醒',
        receivedAt: '2026-12-21T01:05:00Z',
        isUnread: false,
      },
      {
        id: 'm3',
        provider: '163',
        senderName: '招商银行',
        subject: '12月对账单',
        receivedAt: '2026-12-20T16:40:00Z',
        isUnread: true,
      },
      {
        id: 'm4',
        provider: 'custom',
        senderName: 'Stripe',
        subject: 'Invoice paid',
        receivedAt: '2026-12-20T10:10:00Z',
        isUnread: false,
      },
      {
        id: 'm5',
        provider: 'gmail',
        senderName: 'Cloudflare',
        subject: 'Weekly analytics report',
        receivedAt: '2026-12-20T08:00:00Z',
        isUnread: false,
      },
    ],
  },
}

describe('MailWidget', () => {
  it('sanitizeMailAppUrl 仅放行干净的 http(s) 链接，拒绝非法协议与内嵌凭据并剥离查询串', () => {
    expect(sanitizeMailAppUrl('https://mail.pgdream.cn/')).toBe('https://mail.pgdream.cn')
    expect(sanitizeMailAppUrl('https://mail.pgdream.cn/?token=leak#top')).toBe(
      'https://mail.pgdream.cn'
    )
    expect(sanitizeMailAppUrl('http://127.0.0.1:3000/inbox/')).toBe(
      'http://127.0.0.1:3000/inbox'
    )
    expect(sanitizeMailAppUrl('javascript:alert(1)')).toBeNull()
    expect(sanitizeMailAppUrl('data:text/html,<script>alert(1)</script>')).toBeNull()
    expect(sanitizeMailAppUrl('https://user:pass@mail.pgdream.cn')).toBeNull()
    expect(sanitizeMailAppUrl('')).toBeNull()
    expect(formatMailAppHost('https://mail.pgdream.cn')).toBe('mail.pgdream.cn')
    expect(formatMailAppHost('')).toBeNull()
    expect(formatMailAppHost('not-a-valid-url')).toBeNull()
  })

  it('未配置时展示与 MemosWidget/BeeCountWidget 一致的优雅空态与环境变量提示', () => {
    const html = renderToStaticMarkup(
      createElement(MailWidget, { initialConfigured: false })
    )

    expect(html).toContain('邮件雷达')
    expect(html).toContain('未配置')
    expect(html).toContain('PRIVATE_MAIL_URL')
    expect(html).toContain('PRIVATE_MAIL_SUMMARY_TOKEN')
    expect(html).not.toContain('<a ')
  })

  it('正常渲染核心摘要、最近 5 封收件、刷新按钮与合法 http(s) 直达入口', () => {
    const html = renderToStaticMarkup(
      createElement(MailWidget, { initialData: SAMPLE_DATA })
    )

    expect(html).toContain('邮件雷达')
    expect(html).toContain('绑定邮箱')
    expect(html).toContain('3 在线')
    expect(html).toContain('未读邮件')
    expect(html).toContain('重要 4 · 今日收件 19')
    expect(html).toContain('源头已拦截')
    expect(html).toContain('37')
    expect(html).toContain('今日 6 · 规则 8 条')
    expect(html).toContain('源头已退订')
    expect(html).toContain('高噪发件源 2 个')
    expect(html).toContain('近 5 封')
    expect(html).toContain('GitHub')
    expect(html).toContain('PR #42 merged')
    expect(html).toContain('阿里云')
    expect(html).toContain('招商银行')
    expect(html).toContain('Stripe')
    expect(html).toContain('Cloudflare')
    expect(html).toContain('aria-label="刷新邮件摘要"')
    expect(html).toContain(
      'href="https://mail.pgdream.cn" target="_blank" rel="noopener noreferrer"'
    )
    expect(html).toContain('前往 mail.pgdream.cn')
  })

  it('对恶意发件人与主题执行纯 React 文本转义防 XSS，并拦截非法协议直达链接', () => {
    const maliciousData: AdminMailResponse = {
      configured: true,
      mailAppUrl: 'javascript:alert(document.cookie)',
      summary: {
        ...SAMPLE_DATA.summary!,
        latestHighlights: [
          {
            id: 'xss-1',
            provider: 'gmail',
            senderName: '<script>alert("sender")</script>',
            subject: '<img src=x onerror=alert("subject")>',
            receivedAt: '2026-12-21T02:20:00Z',
            isUnread: true,
          },
        ],
      },
    }

    const html = renderToStaticMarkup(
      createElement(MailWidget, {
        initialData: maliciousData,
        externalUrl: 'data:text/html,<h1>evil</h1>',
      })
    )

    expect(html).not.toContain('<script>')
    expect(html).not.toContain('<img src=x')
    expect(html).toContain('&lt;script&gt;alert(&quot;sender&quot;)&lt;/script&gt;')
    expect(html).toContain('&lt;img src=x onerror=alert(&quot;subject&quot;)&gt;')
    expect(html).not.toContain('javascript:')
    expect(html).not.toContain('data:text/html')
    expect(html).not.toContain('<a ')
  })

  it('离线或报错态展示柔和错误横幅，同时保留刷新按钮与合法直达链接', () => {
    const html = renderToStaticMarkup(
      createElement(MailWidget, {
        initialConfigured: true,
        externalUrl: 'https://mail.pgdream.cn',
        initialError: '无法连接到邮件服务',
      })
    )

    expect(html).toContain('无法连接到邮件服务')
    expect(html).toContain('暂未获取到邮件摘要，请稍后刷新重试')
    expect(html).toContain('aria-label="刷新邮件摘要"')
    expect(html).toContain('href="https://mail.pgdream.cn"')
  })

  it('无近期邮件时展示优雅空列表占位，同步异常账号以醒目提示渲染', () => {
    const emptyHighlightsData: AdminMailResponse = {
      configured: true,
      mailAppUrl: 'https://mail.pgdream.cn',
      summary: {
        ...SAMPLE_DATA.summary!,
        accounts: { total: 2, connected: 1, error: 1, providers: ['gmail'] },
        latestHighlights: [],
      },
    }

    const html = renderToStaticMarkup(
      createElement(MailWidget, { initialData: emptyHighlightsData })
    )

    expect(html).toContain('1 个邮箱异常')
    expect(html).toContain('1 个同步异常')
    expect(html).toContain('暂无近期收件')
  })
})
