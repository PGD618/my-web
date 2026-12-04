// 后台各接口的响应类型。字段名以 Python 后端为准
// （my-web-agent/src/agent/api/admin/memories.py、memory/memos_client.py）。
//
// 记忆模块已完全切到 MemOS（见 docs/MEMORY_OPTIMIZATIONS.md），不再有本地的
// confirmed_facts/profile_card/semantic_entries/自传 等结构。

// ─── GET /admin/memories ───

export interface MemosMemory {
  id: string
  text: string
  memory_type: string
  status: string
  relativity: number
  created_at: string | null
  info: Record<string, string>
}
