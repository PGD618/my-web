'use client'

import { useState } from 'react'
import { FiDatabase, FiTrash2, FiSend } from 'react-icons/fi'
import { AdminPageShell } from '@/features/admin/components/AdminPageShell'
import { ReviewList } from '@/features/admin/components/ReviewList'
import { ActionButton } from '@/features/admin/components/ActionButton'
import { AdminCard } from '@/features/admin/components/AdminCard'
import { ConfirmDialog } from '@/features/admin/components/ConfirmDialog'
import { ErrorBanner } from '@/features/admin/components/ErrorBanner'
import { LoadingText } from '@/features/admin/components/LoadingText'
import { useAdminMutation, useAdminResource } from '@/features/admin/hooks/useAdminResource'
import type { MemosMemory } from '@/features/admin/types'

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
  const { processingId, errors, setError, run } = useAdminMutation()
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState('')
  const [feedbackSending, setFeedbackSending] = useState(false)
  const [feedbackDone, setFeedbackDone] = useState(false)
  const items = data ?? []

  async function handleDelete(id: string) {
    await run(id, () => fetch(`/api/admin/memories/${id}`, { method: 'DELETE' }), {
      networkError: '删除失败，请重试',
      onSuccess: () => setData(prev => (prev ?? []).filter(item => item.id !== id)),
    })
    setConfirmDeleteId(null)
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
        message="确认删除这条记忆吗？没有撤销。"
        confirmLabel="删除"
        isDangerous
        isLoading={processingId === confirmDeleteId}
        onConfirm={() => {
          if (confirmDeleteId) handleDelete(confirmDeleteId)
        }}
        onCancel={() => setConfirmDeleteId(null)}
      />

      <AdminCard className="mb-6 p-4">
        <p className="mb-2 text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-600">纠错</p>
        <p className="mb-3 text-xs font-light text-zinc-500">
          记错了就在这里说一遍，比如"不对，是明天"——MemOS 会按这句话修正已有记忆，不是新增一条。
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
        <ReviewList
          items={items}
          getKey={item => item.id}
          emptyLabel="暂无记忆"
          renderItem={item => (
            <AdminCard className="flex items-start justify-between gap-4 p-4">
              <div className="min-w-0 flex-1">
                <p className="text-sm text-white">{item.text}</p>
                {item.created_at && (
                  <p className="mt-1 text-[10px] text-zinc-600">{item.created_at}</p>
                )}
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
      )}
    </AdminPageShell>
  )
}
