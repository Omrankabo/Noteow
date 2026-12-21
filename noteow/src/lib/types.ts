export type ItemType = 'note' | 'task' | 'checklist' | 'voice' | 'image'
export const SPACES = [
  { name: 'Studies', color: 'yellow' },
  { name: 'Work', color: 'orange' },
  { name: 'Personal', color: 'green' },
  { name: 'Sales', color: 'blue' },
] as const
export type SpaceName = (typeof SPACES)[number]['name']

export interface Picture { id: string; mime: string }

export interface Item {
  id: string
  type: ItemType
  title: string
  body: string // Markdown. Checklists are "- [ ] text" lines.
  space: SpaceName
  pinned: boolean
  tags: string[]
  dueAt?: string // local time, "YYYY-MM-DDTHH:mm"
  done?: boolean
  createdAt: string // ISO
  updatedAt: string // ISO
  deletedAt?: string
  images?: Picture[]
  project?: { id: string; stage: string } // where it sits is worked out in lib/projects.ts
  people?: string[] // contact ids
}
