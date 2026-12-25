import { createContext, useContext, useEffect, useRef, useSyncExternalStore } from 'react'
import type { Assistant } from './assistant'

export const AssistantContext = createContext<Assistant | null>(null)
export function useAssistant() {
  const a = useContext(AssistantContext)
  if (!a) throw new Error('This part belongs inside Jarvis.')
  return a
}
export function useView() {
  const a = useAssistant()
  return useSyncExternalStore(a.subscribe, a.getView, a.getView)
}
/** Draw something on every frame, straight to the page, without a React render. */
export function useDraw(fn: (dt: number) => void) {
  const a = useAssistant()
  const latest = useRef(fn)
  latest.current = fn
  useEffect(() => a.onFrame((dt) => latest.current(dt)), [a])
}
