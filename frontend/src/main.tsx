import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import '@fontsource-variable/inter'
import './index.css'

import App from './App'
import DemoProvider from './context/DemoProvider'
import ToastProvider from './context/ToastProvider'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DemoProvider>
      <ToastProvider><App /></ToastProvider>
    </DemoProvider>
  </StrictMode>,
)
