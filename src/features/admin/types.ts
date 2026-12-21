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

// ─── GET/POST /api/admin/memos ───

export type AdminMemoVisibility = 'PRIVATE' | 'PUBLIC' | 'PROTECTED'

export interface AdminMemoItem {
  name: string
  content: string
  visibility: AdminMemoVisibility
  createTime: string | null
  updateTime: string | null
  tags: string[]
}

export interface AdminMemosResponse {
  configured: boolean
  items: AdminMemoItem[]
  error?: string
}

// ─── GET /api/admin/beecount ───

export interface BeeCountLedgerSummary {
  id: string
  name: string
  currency: string
  transactionCount: number
  incomeTotal: number
  expenseTotal: number
  balance: number
}

export interface BeeCountSummary {
  ledgerCount: number
  accountCount: number | null
  currency: string
  multiCurrency: boolean
  totalTransactions: number
  totalAssets: number | null
  totalLiabilities: number | null
  netWorth: number | null
  ledgers: BeeCountLedgerSummary[]
}

export interface BeeCountCategoryRank {
  id: string | null
  name: string
  total: number
  txCount: number
  pct: number
}

export interface BeeCountAnalytics {
  period: string | null
  transactionCount: number
  incomeTotal: number
  expenseTotal: number
  netBalance: number
  distinctDays: number
  topCategories: BeeCountCategoryRank[]
}

export interface BeeCountAllocationSlice {
  id: string
  name: string
  color: string
  isUnassigned: boolean
  value: number
  actualPct: number
  targetPct: number | null
  diffPct: number | null
  rebalanceDelta: number | null
}

export interface BeeCountAssetAllocation {
  configured: boolean
  baseCurrency: string
  multiCurrency: boolean
  total: number
  maxDriftPct: number | null
  needsRebalance: boolean
  warningCount: number
  slices: BeeCountAllocationSlice[]
}

export interface BeeCountResponse {
  configured: boolean
  fetchedAt?: string
  summary?: BeeCountSummary | null
  analytics?: BeeCountAnalytics | null
  assetAllocation?: BeeCountAssetAllocation | null
  partialErrors?: Record<string, string>
}

// ─── GET /api/admin/mail ───

export type MailProvider = 'gmail' | 'qq' | '163' | 'custom'

export interface MailAccountsSummary {
  total: number
  connected: number
  error: number
  providers: MailProvider[]
}

export interface MailInboxSummary {
  unreadTotal: number
  unreadImportant: number
  todayReceived: number
}

export interface MailShieldSummary {
  activeRules: number
  blockedToday: number
  blocked7d: number
  unsubscribedTotal: number
  noisySendersCount: number
}

export interface MailHighlightMessage {
  id: string
  provider: MailProvider
  senderName: string
  subject: string
  receivedAt: string | null
  isUnread: boolean
}

export interface MailSummaryData {
  generatedAt: string | null
  accounts: MailAccountsSummary
  inbox: MailInboxSummary
  shield: MailShieldSummary
  latestHighlights: MailHighlightMessage[]
}

export interface AdminMailResponse {
  configured: boolean
  mailAppUrl?: string | null
  summary?: MailSummaryData | null
  error?: string
}

// ─── GET /api/admin/agent-status & POST /api/admin/ingest/sync ───

export type HealthState = 'healthy' | 'degraded' | 'unknown'

export interface AgentMcpServerStatus {
  name: string
  connected: boolean
  toolCount?: number | null
}

export interface AgentStatusView {
  online: boolean
  supported: boolean
  error?: string
  lancedb: HealthState
  fts5: HealthState
  memos: HealthState
  ragChunks: number | null
  memoryCount: number | null
  mcpServers: AgentMcpServerStatus[]
  lastSyncAt: string | null
}
