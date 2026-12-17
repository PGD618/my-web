'use client'

import { useState } from 'react'
import { FiDatabase, FiTrash2, FiSend, FiRefreshCw } from 'react-icons/fi'
import { AdminPageShell } from '@/features/admin/components/AdminPageShell'
import { ReviewList } from '@/features/admin/components/ReviewList'
import { ActionButton } from '@/features/admin/components/ActionButton'
import { AdminCard } from '@/features/admin/components/AdminCard'
import { ConfirmDialog } from '@/features/admin/components/ConfirmDialog'
import { ErrorBanner } from '@/features/admin/components/ErrorBanner'
import { LoadingText } from '@/features/admin/components/LoadingText'
import { useAdminMutation, useAdminResource } from '@/features/admin/hooks/useAdminResource'
import type { MemoryNarrative, MemosMemory } from '@/features/admin/types'

/**
 * 记忆浏览：直接读写 MemOS（agent 侧的 /admin/memories 代理），不再有待审核/合并/自传。
 * 删错了没有撤销，只有事后手动再说一遍；纠错走下面的反馈框，让 MemOS 按内容修正，
 * 不是"同一句话又说一遍"的强化——MemOS 没有强化计数。
 */
export function AdminMemoriesClient() {
  const { data, setData, loading, error } = useAdminResource<MemosMemory[]>(
    '/api/admin/memories',
    json => json.items ?? []
  )
  // 青砚口吻的概括。和下面的条目列表分开加载：生成要调一次 LLM，慢或失败都不该拖住列表。
  const narrative = useAdminResource<MemoryNarrative>('/api/admin/memories/narrative', json => json, {
    errorMessage: status => `生成失败（${status}），稍后重试`,
  })
  const [regenerating, setRegenerating] = useState(false)
  const { processingId, errors, setError, run } = useAdminMutation()
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState('')
  const [feedbackSending, setFeedbackSending] = useState(false)
  const [feedbackDone, setFeedbackDone] = useState(false)
  const items = data ?? []

  // 一条展示可能折叠了几条相似记忆。只删代表那条会让旧的一条"冒出来"，
  // 所以删除时把整组一起删；任何一条失败就不更新列表，让用户重试。
  async function handleDelete(id: string) {
    const target = items.find(item => item.id === id)
    const ids = [id, ...(target?.duplicate_ids ?? [])]
    await run(
      id,
      async () => {
        for (const memoryId of ids) {
          const res = await fetch(`/api/admin/memories/${encodeURIComponent(memoryId)}`, { method: 'DELETE' })
          if (!res.ok) return res
        }
        return new Response(null, { status: 200 })
      },
      {
        networkError: '删除失败，请重试',
        onSuccess: () => setData(prev => (prev ?? []).filter(item => item.id !== id)),
      }
    )
    setConfirmDeleteId(null)
  }

  async function handleRegenerate() {
    setRegenerating(true)
    try {
      const res = await fetch('/api/admin/memories/narrative?refresh=true')
      if (res.ok) narrative.setData(await res.json())
      else setError('narrative', `生成失败（${res.status}）`)
    } catch {
      setError('narrative', '生成失败，请重试')
    } finally {
      setRegenerating(false)
    }
  }

  async function handleFeedback() {
    if (!feedback.trim()) return
    setFeedbackSending(true)
    setFeedbackDone(false)
    setError('feedback', null)
    try {
      const res = await fetch('/api/admin/memories/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: feedback }),
      })
      if (!res.ok) {
        setError('feedback', `发送失败（${res.status}）`)
        return
      }
      setFeedback('')
      setFeedbackDone(true)
    } catch {
      setError('feedback', '发送失败，请重试')
    } finally {
      setFeedbackSending(false)
    }
  }

  return (
    <AdminPageShell icon={FiDatabase} title="记忆浏览" subtitle="MemOS Memories">
      <ConfirmDialog
        isOpen={confirmDeleteId !== null}
        title="删除记忆"
        message="确认删除这条记忆吗？折叠在里面的相似记忆会一起删除，没有撤销。"
        confirmLabel="删除"
        isDangerous
        isLoading={processingId === confirmDeleteId}
        onConfirm={() => {
          if (confirmDeleteId) handleDelete(confirmDeleteId)
        }}
        onCancel={() => setConfirmDeleteId(null)}
      />

      <AdminCard className="mb-6 p-5">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-600">青砚眼中的你</p>
          <ActionButton
            icon={FiRefreshCw}
            label="换个说法"
            disabled={regenerating || narrative.loading}
            onClick={handleRegenerate}
          />
        </div>
        {narrative.loading || regenerating ? (
          <LoadingText />
        ) : narrative.data?.text ? (
          <>
            <p className="whitespace-pre-line text-sm font-light leading-7 text-zinc-200">{narrative.data.text}</p>
            <p className="mt-3 text-[10px] text-zinc-600">
              基于 {narrative.data.memory_count} 条记忆整理，由模型转述，细节以下方的原始记忆为准。
            </p>
          </>
        ) : (
          !narrative.error && <p className="text-xs font-light text-zinc-500">还没有记忆可以讲。</p>
        )}
        <ErrorBanner message={narrative.error ?? errors.narrative} className="mt-2" />
      </AdminCard>

      <AdminCard className="mb-6 p-4">
        <p className="mb-2 text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-600">纠错</p>
        <p className="mb-3 text-xs font-light text-zinc-500">
          记错了就在这里说一遍，比如「不对，是明天」——MemOS 会按这句话修正已有记忆，不是新增一条。
        </p>
        <div className="flex gap-2">
          <input
            value={feedback}
            onChange={e => {
              setFeedback(e.target.value)
              setFeedbackDone(false)
            }}
            onKeyDown={e => {
              if (e.key === 'Enter') handleFeedback()
            }}
            placeholder="不对，是……"
            className="flex-1 rounded-xl border border-white/10 bg-zinc-950/60 px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-white/20 focus:outline-none"
          />
          <ActionButton
            icon={FiSend}
            label="发送"
            disabled={feedbackSending || !feedback.trim()}
            onClick={handleFeedback}
          />
        </div>
        <ErrorBanner message={errors.feedback} className="mt-2" />
        {feedbackDone && <p className="mt-2 text-xs font-light text-emerald-400">已发送</p>}
      </AdminCard>

      <ErrorBanner message={error} />
      {loading ? (
        <LoadingText />
      ) : (
        <>
          <p className="mb-3 text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-600">原始记忆</p>
          <ReviewList
            items={items}
            getKey={item => item.id}
            emptyLabel="暂无记忆"
            renderItem={item => (
              <AdminCard className="flex items-start justify-between gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-white">{item.text}</p>
                  <p className="mt-1 text-[10px] text-zinc-600">
                    {item.created_at}
                    {(item.duplicate_ids?.length ?? 0) > 0 && (
                      <span className="ml-2 text-zinc-500">另有 {item.duplicate_ids?.length} 条相似记忆已折叠</span>
                    )}
                  </p>
                </div>
                <ActionButton
                  icon={FiTrash2}
                  label="删除"
                  variant="danger"
                  disabled={processingId === item.id}
                  onClick={() => setConfirmDeleteId(item.id)}
                />
              </AdminCard>
            )}
          />
        </>
      )}
    </AdminPageShell>
  )
}
