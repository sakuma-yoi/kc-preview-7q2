import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '#fonts'
import './styles.css'
import App from './App'

// iPhone の Safari で、押しているあいだの見た目（:active）を効かせるため
document.addEventListener('touchstart', () => {}, { passive: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
