import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { dauerhaftSpeichern } from './store'
import { syncStarten } from './sync'
import './styles.css'

dauerhaftSpeichern()
syncStarten()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
