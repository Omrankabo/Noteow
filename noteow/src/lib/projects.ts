import type { Base } from './business'
import type { Item, SpaceName } from './types'

export interface ProjectStage { id: string; name: string }
/** `stages` always has at least two. The last one means finished. */
export interface Project extends Base { title: string; goal: string; space: SpaceName; stages: ProjectStage[]; due?: string; dealId?: string; finishedAt?: string }

export const TEMPLATES = {
  Simple: ['To do', 'Doing', 'Done'],
  Study: ['To read', 'Learning', 'Revising', 'Done'],
  'Client job': ['Planned', 'In progress', 'Waiting on client', 'Review', 'Done'],
} as const

/** Where a note sits on the board. Finished notes are always in the last stage, so ticking one on Today
 *  moves it there and unticking brings it back. A stage that was removed counts as the first one. */
export function stageOf(it: Item, p: Project): string {
  const last = p.stages.at(-1)!, open = p.stages.slice(0, -1), at = it.project?.stage
  if (it.done) return last.id
  return open.find(s => s.id === at)?.id ?? (at === last.id ? open.at(-1)! : open[0]).id
}

/** The change that puts a note on a project, moves it to a stage, or takes it off (no project). */
export function place(it: Item, p?: Project, stage?: string): Partial<Item> {
  if (!p) return { project: undefined, done: it.dueAt ? it.done : false }
  const here = it.project?.id === p.id ? it.project.stage : p.stages[0].id
  if (!stage) return { project: { id: p.id, stage: here } }
  // The stage it came from is kept, for when it is unticked.
  return stage === p.stages.at(-1)!.id ? { project: { id: p.id, stage: here }, done: true } : { project: { id: p.id, stage }, done: false }
}

const byDue = (a: Item, b: Item) => (a.dueAt ?? '9').localeCompare(b.dueAt ?? '9') || a.createdAt.localeCompare(b.createdAt)
export const notesIn = (items: Item[], p: Project) => items.filter(i => !i.deletedAt && i.project?.id === p.id).sort(byDue)
export const progress = (items: Item[], p: Project) => { const l = notesIn(items, p); return { done: l.filter(i => i.done).length, all: l.length } }
export const progressLabel = (x: { done: number; all: number }) => (x.all ? `${x.done} of ${x.all} finished` : 'No notes yet')
export const projectLabel = (p: Pick<Project, 'title'>) => p.title.trim() || 'Untitled project'

/** New stages go before the last one, so "Done" stays the end. */
export const addStage = (stages: ProjectStage[], s: ProjectStage) => [...stages.slice(0, -1), s, stages.at(-1)!]
export function moveStage(stages: ProjectStage[], i: number, by: 1 | -1): ProjectStage[] {
  const to = i + by; if (to < 0 || to >= stages.length) return stages
  const out = [...stages]; [out[i], out[to]] = [out[to], out[i]]; return out
}
