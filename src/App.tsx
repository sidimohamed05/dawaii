import { Navigate, Route, Routes } from 'react-router'
import Citizen from './pages/Citizen'
import Pro from './pages/Pro'

export default function App() {
  return (
    <div className="min-h-dvh bg-bg text-fg">
      <Routes>
        <Route path="/" element={<Navigate to="/citizen" replace />} />
        <Route path="/citizen" element={<Citizen />} />
        <Route path="/pro" element={<Pro />} />
        <Route path="*" element={<Navigate to="/citizen" replace />} />
      </Routes>
    </div>
  )
}
