// 后台各接口与私人控制台的共享类型。
// MemOS 记忆接口字段名以 Python 后端为准
// （my-web-agent/src/agent/api/admin/memories.py、memory/memos_client.py）。

// ─── GET /admin/memories ───

export interface MemosMemory {
  id: string
  text: string
  memory_type: string
  status: string
  relativity: number
  created_at: string | null
  info: Record<string, string>
  /** 被折叠进这一条的相似旧条目 id（库里仍保留，删除时一并删） */
  duplicate_ids?: string[]
}

// ─── GET /admin/memories/narrative ───

export interface MemoryNarrative {
  text: string
  memory_count: number
  cached: boolean
}

// ─── 私人应用入口（仅站主登录后由服务端下发） ───

export type PrivateAppIcon = 'memo' | 'finance' | 'tool'
export type PrivateAppAccent = 'emerald' | 'amber' | 'blue' | 'violet'
export type PrivateAppStatus = 'online' | 'offline' | 'unconfigured'

export interface PrivateAppProbeResult {
  status: PrivateAppStatus
  /** 服务当前运行版本号（服务端实时探测，仅站主可见） */
  version?: string | null
  /** 附加版本信息（例如 BeeCount 推荐客户端版本） */
  meta?: string | null
}

export interface PrivateAppView {
  id: string
  name: string
  subtitle: string
  description: string
  /** 未配置环境变量时为 null，前端显示配置提示而非外链 */
  url: string | null
  envVar?: string
  icon: PrivateAppIcon
  accent: PrivateAppAccent
}
