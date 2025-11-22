import { Routes, Route, Navigate } from 'react-router-dom'
import { useState, useEffect } from 'react'

import Navbar from './components/Navbar'
import Dashboard from './pages/Dashboard'
import Upload from './pages/Upload'
import LogDetail from './pages/LogDetail'
import Settings from './pages/Settings'

import { api } from './services/api'

function App() {
  const [isLoading, setIsLoading] = useState(true)
  const [apiStatus, setApiStatus] = useState('unknown')

  useEffect(() => {
    checkApiHealth()
  }, [])

  const checkApiHealth = async () => {
    try {
      await api.get('/health')
      setApiStatus('healthy')
    } catch (error) {
      console.error('API health check failed:', error)
      setApiStatus('unhealthy')
    } finally {
      setIsLoading(false)
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="loading-spinner w-8 h-8 mx-auto mb-4"></div>
          <p className="text-gray-600">Starting Intelligent Log Analyzer...</p>
        </div>
      </div>
    )
  }

  if (apiStatus === 'unhealthy') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md">
          <div className="text-red-500 text-6xl mb-4">⚠️</div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            Backend Server Unavailable
          </h1>
          <p className="text-gray-600 mb-6">
            Unable to connect to the backend server. Please ensure the server is running on port 5000.
          </p>
          <button 
            onClick={checkApiHealth}
            className="btn-primary"
          >
            Retry Connection
          </button>
          <div className="mt-6 text-left bg-gray-100 p-4 rounded-lg text-sm">
            <p className="font-medium mb-2">To start the backend server:</p>
            <div className="code-block text-xs">
              cd backend<br />
              npm install<br />
              npm run dev
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      
      <main className="container mx-auto px-4 py-8 max-w-7xl">
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/upload" element={<Upload />} />
          <Route path="/log/:id" element={<LogDetail />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </div>
  )
}

function NotFound() {
  return (
    <div className="text-center py-16">
      <div className="text-6xl mb-4">🔍</div>
      <h1 className="text-3xl font-bold text-gray-900 mb-2">Page Not Found</h1>
      <p className="text-gray-600 mb-6">
        The page you're looking for doesn't exist.
      </p>
      <button 
        onClick={() => window.history.back()}
        className="btn-secondary mr-4"
      >
        Go Back
      </button>
      <button 
        onClick={() => window.location.href = '/dashboard'}
        className="btn-primary"
      >
        Go to Dashboard
      </button>
    </div>
  )
}

export default App