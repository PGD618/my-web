// AI 宠物对话的消息类型，前端对话框和 /api/chat 路由共用。

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  // ISO8601，agent 侧会话护栏（超过 2 小时未活动自动重置）用它判断时长，
  // 见 my-web-agent/src/agent/memory/short_term.py。
  timestamp?: string
  /** 回答中关联的站内项目 ID（仅用于前端渲染可点击的站内直达项目卡片，不回传给后端） */
  projectIds?: string[]
}

export interface ChatRequest {
  messages: ChatMessage[]
}
