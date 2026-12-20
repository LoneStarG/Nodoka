import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { dauerhaftSpeichern } from './store'
import './styles.css'

dauerhaftSpeichern()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
