import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { Jarvis } from './jarvis'
import { services } from './services'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* other looks: arc-cyan, ember-gold, crimson-ops, violet, ice */}
    <Jarvis look="emerald-grid" {...services} />
  </StrictMode>,
)
