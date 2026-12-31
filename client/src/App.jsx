import { Routes, Route, Navigate } from 'react-router-dom'
import StoreFront from './pages/StoreFront'
import AccessPage from './pages/AccessPage'
import AdminPage from './pages/AdminPage'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<StoreFront />} />
      <Route path="/access/:token" element={<AccessPage />} />
      <Route path="/admin" element={<AdminPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
