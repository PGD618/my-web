// AI 宠物对话的消息类型，前端对话框和 /api/chat 路由共用。

import type { SiteNavigationItem } from '@/data/siteRoutes'

export type { SiteNavigationItem }

export type ToolCallState = 'running' | 'done' | 'error'

export interface ToolCallStatus {
  name: string
  source: string
  label: string
  state: ToolCallState
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  // ISO8601，agent 侧会话护栏（超过 2 小时未活动自动重置）用它判断时长，
  // 见 my-web-agent/src/agent/memory/short_term.py。
  timestamp?: string
  /** 回答中关联的站内项目 ID（仅用于前端渲染可点击的站内直达项目卡片，不回传给后端） */
  projectIds?: string[]
  /** 回答中关联的站内向导跳转提示（经公开路由白名单校验后仅用于前端渲染，不回传给后端） */
  navigations?: SiteNavigationItem[]
  /** 本轮回答期间触发的工具/MCP 调用状态（仅用于前端渲染极简状态胶囊，不回传给后端） */
  toolCalls?: ToolCallStatus[]
}

export interface ChatRequest {
  messages: ChatMessage[]
  /** 按标签页持久化的轻量会话 ID，供 agent 保持短时会话连续性 */
  sessionId?: string
}
