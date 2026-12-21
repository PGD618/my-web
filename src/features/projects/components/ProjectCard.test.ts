import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { getProjectById } from '@/data/projects'
import { ProjectCard } from './ProjectCard'

describe('ProjectCard', () => {
  it('为 Memos（二创定制版）展示「开源二创」徽标、上游原作者致谢链接与片羽随记入口', () => {
    const project = getProjectById('memos-custom')
    expect(project).toBeDefined()

    const html = renderToStaticMarkup(
      createElement(ProjectCard, {
        project: project!,
        variant: 'grid',
        onClick: vi.fn(),
      })
    )

    expect(html).toContain('开源二创')
    expect(html).toContain('致谢上游：')
    expect(html).toContain('usememos/memos')
    expect(html).toContain('href="https://github.com/usememos/memos"')
    expect(html).toContain('href="https://www.pgdream.cn/notes"')
    expect(html).toContain('片羽随记')
  })

  it('为 BeeCount（蜜蜂记账 · 二创定制版）展示「开源二创」徽标与双上游仓库致谢，不暴露私人财务实例链接', () => {
    const project = getProjectById('beecount-custom')
    expect(project).toBeDefined()

    const html = renderToStaticMarkup(
      createElement(ProjectCard, {
        project: project!,
        variant: 'grid',
        onClick: vi.fn(),
      })
    )

    expect(html).toContain('开源二创')
    expect(html).toContain('致谢上游：')
    expect(html).toContain('TNT-Likely/BeeCount')
    expect(html).toContain('TNT-Likely/BeeCount-Cloud')
    expect(html).toContain('href="https://github.com/TNT-Likely/BeeCount"')
    expect(html).toContain('href="https://github.com/TNT-Likely/BeeCount-Cloud"')
    expect(html).not.toContain('beecount.pgdream.cn')
  })

  it('为原创自研项目 My Mail 区分于二创，展示「自研私有部署」且不放私有仓库外链', () => {
    const project = getProjectById('my-mail')
    expect(project).toBeDefined()

    const html = renderToStaticMarkup(
      createElement(ProjectCard, {
        project: project!,
        variant: 'grid',
        onClick: vi.fn(),
      })
    )

    expect(html).not.toContain('开源二创')
    expect(html).not.toContain('致谢上游：')
    expect(html).toContain('自研私有部署')
    expect(html).not.toContain('github.com/PGD618/my-mail')
    expect(html).not.toContain('mail.pgdream.cn')
  })
})
