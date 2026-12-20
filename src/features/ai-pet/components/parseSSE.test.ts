import { describe, expect, it } from 'vitest'
import { createSSEParser, parseSSEEvent, parseSSEEvents } from './parseSSE'

const encode = (s: string) => new TextEncoder().encode(s)

describe('createSSEParser', () => {
  it('中文字符的字节被切在两个 chunk 之间时不乱码', () => {
    const bytes = encode('data: {"type":"content","content":"你好"}\n')
    // "你" 占 3 个字节，从它中间切开
    const cut = bytes.indexOf(0xe4) + 1
    const parser = createSSEParser()

    const first = parser.push(bytes.slice(0, cut))
    const second = parser.push(bytes.slice(cut))

    expect(first).toEqual([])
    expect(second).toEqual(['{"type":"content","content":"你好"}'])
    expect(JSON.parse(second[0]).content).toBe('你好')
  })

  it('一行被切在两个 chunk 之间时拼接后再返回', () => {
    const parser = createSSEParser()

    const first = parser.push(encode('data: {"type":"intent_start"}\ndata: {"type":"con'))
    const second = parser.push(encode('tent","content":"abc"}\ndata: [DONE]\n'))

    expect(first).toEqual(['{"type":"intent_start"}'])
    expect(second).toEqual(['{"type":"content","content":"abc"}'])
  })

  it('流结束时 flush 出没有换行结尾的最后一行', () => {
    const parser = createSSEParser()

    expect(parser.push(encode('data: {"content":"末行"}'))).toEqual([])
    expect(parser.flush()).toEqual(['{"content":"末行"}'])
  })

  it('遵循 WHATWG SSE 规范，支持 data: 后无空格或仅去除首个空格', () => {
    const parser = createSSEParser()

    const out = parser.push(
      encode('data:{"content":"紧贴"}\ndata:  {"content":"保留前导空格"}\ndata:[DONE]\n')
    )
    expect(out).toEqual(['{"content":"紧贴"}', ' {"content":"保留前导空格"}'])
  })
})

describe('parseSSEEvent / parseSSEEvents', () => {
  it('正确解析 tool 状态帧（running / done / error）', () => {
    expect(
      parseSSEEvent(
        JSON.stringify({
          tool: {
            name: 'beecount_monthly_summary',
            source: 'BeeCount',
            label: '查询本月消费统计',
            state: 'running',
          },
        })
      )
    ).toEqual({
      type: 'tool',
      tool: {
        name: 'beecount_monthly_summary',
        source: 'BeeCount',
        label: '查询本月消费统计',
        state: 'running',
      },
    })

    expect(
      parseSSEEvent(
        JSON.stringify({
          tool: {
            name: 'memos_search',
            source: 'Memos',
            label: '检索公开随记',
            state: 'done',
          },
        })
      )
    ).toEqual({
      type: 'tool',
      tool: {
        name: 'memos_search',
        source: 'Memos',
        label: '检索公开随记',
        state: 'done',
      },
    })

    expect(
      parseSSEEvent(
        JSON.stringify({
          tool: {
            name: 'beecount_asset_allocation',
            source: 'BeeCount',
            label: '拉取资产配置',
            state: 'error',
          },
        })
      )
    ).toEqual({
      type: 'tool',
      tool: {
        name: 'beecount_asset_allocation',
        source: 'BeeCount',
        label: '拉取资产配置',
        state: 'error',
      },
    })
  })

  it('忽略非法的 tool 状态或缺失 name 的载荷', () => {
    expect(
      parseSSEEvent(
        JSON.stringify({
          tool: { name: 'foo', source: 'MCP', label: 'bad', state: 'unknown' },
        })
      )
    ).toBeNull()

    expect(
      parseSSEEvent(
        JSON.stringify({
          tool: { name: '  ', source: 'MCP', label: 'missing', state: 'running' },
        })
      )
    ).toBeNull()
  })

  it('兼容 content / status / projects / error / done 多类事件帧', () => {
    expect(parseSSEEvent('{"status":"thinking"}')).toEqual({
      type: 'status',
      status: 'thinking',
    })
    expect(parseSSEEvent('{"content":"青砚在此"}')).toEqual({
      type: 'content',
      content: '青砚在此',
    })
    expect(parseSSEEvent('{"projects":["zenith-hub","golden-nanmu-music"]}')).toEqual({
      type: 'projects',
      projects: ['zenith-hub', 'golden-nanmu-music'],
    })
    expect(parseSSEEvent('{"error":"超时"}')).toEqual({
      type: 'error',
      error: '超时',
    })
    expect(parseSSEEvent('[DONE]')).toEqual({ type: 'done' })
    expect(parseSSEEvents('not-json')).toEqual([])
  })

  it('正确解析 type="navigations" 与直接带 navigations 数组的站内向导事件，并过滤非法路径与限流 3 条', () => {
    expect(
      parseSSEEvent(
        JSON.stringify({
          type: 'navigations',
          items: [
            { path: '/admin', label: '后台入口', reason: '应被静默丢弃' },
            { path: '/api/site/context', label: '接口', reason: '应被静默丢弃' },
            { path: '/notes', label: '查看片羽随记', reason: '浏览最新公开随记' },
            { path: '/projects#golden-nanmu-music', label: '金丝楠音乐', reason: '直达作品卡片' },
            { path: '/experience', label: '履历时间线' },
            { path: '/about', label: '超出第 4 条应截断' },
          ],
        })
      )
    ).toEqual({
      type: 'navigations',
      items: [
        { path: '/notes', label: '查看片羽随记', reason: '浏览最新公开随记' },
        { path: '/projects#golden-nanmu-music', label: '金丝楠音乐', reason: '直达作品卡片' },
        { path: '/experience', label: '履历时间线' },
      ],
    })

    expect(
      parseSSEEvent(
        JSON.stringify({
          navigations: [
            { path: '//evil.example', label: '开放跳转' },
            { path: '/about', label: '关于我', reason: '查看个人简介与联系方式' },
          ],
        })
      )
    ).toEqual({
      type: 'navigations',
      items: [{ path: '/about', label: '关于我', reason: '查看个人简介与联系方式' }],
    })

    // 全部非法时静默丢弃，不产生 navigations 事件
    expect(
      parseSSEEvent(
        JSON.stringify({
          type: 'navigations',
          items: [
            { path: '/admin/memories', label: '记忆库' },
            { path: 'javascript:alert(1)', label: 'XSS' },
            { path: '/unknown-page', label: '未知页' },
          ],
        })
      )
    ).toBeNull()
  })
})
