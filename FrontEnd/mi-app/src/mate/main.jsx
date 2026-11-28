import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../index.css'
import '../App.css'
import '../components/Calculadora.css'
import './mate.css'
import MateApp from './MateApp.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <MateApp />
  </StrictMode>,
)
