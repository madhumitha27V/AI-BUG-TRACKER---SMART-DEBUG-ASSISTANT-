import axios from 'axios'
import toast from 'react-hot-toast'

// Create axios instance with base configuration
const api = axios.create({
  baseURL: '/api',
  timeout: 30000, // 30 seconds for file uploads
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor
api.interceptors.request.use(
  (config) => {
    // Add any auth tokens here if needed
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Response interceptor
api.interceptors.response.use(
  (response) => {
    return response
  },
  (error) => {
    // Handle global errors
    if (error.code === 'ECONNABORTED') {
      toast.error('Request timeout. Please try again.')
    } else if (error.response?.status === 500) {
      toast.error('Server error. Please try again later.')
    } else if (error.response?.status === 404) {
      toast.error('Resource not found.')
    } else if (!error.response) {
      toast.error('Network error. Please check your connection.')
    }
    
    return Promise.reject(error)
  }
)

// API service functions
export const logService = {
  // Upload a log file
  upload: async (file, metadata = {}) => {
    const formData = new FormData()
    formData.append('logFile', file)
    
    // Add metadata
    Object.keys(metadata).forEach(key => {
      if (metadata[key] !== undefined && metadata[key] !== null) {
        formData.append(key, metadata[key])
      }
    })
    
    const response = await api.post('/logs/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total)
        // You can use this for upload progress bars
        console.log(`Upload progress: ${progress}%`)
      }
    })
    
    return response.data
  },

  // Get all logs with pagination
  getAll: async (page = 1, limit = 20) => {
    const response = await api.get(`/logs?page=${page}&limit=${limit}`)
    return response.data
  },

  // Get a specific log by ID
  getById: async (id) => {
    const response = await api.get(`/logs/${id}`)
    return response.data
  },

  // Reanalyze a log
  reanalyze: async (id) => {
    const response = await api.post(`/logs/${id}/reanalyze`)
    return response.data
  },

  // Delete a log
  delete: async (id) => {
    const response = await api.delete(`/logs/${id}`)
    return response.data
  },

  // Get dashboard statistics
  getDashboardStats: async () => {
    const response = await api.get('/logs/dashboard/stats')
    return response.data
  },

  // Search logs
  search: async (query, filters = {}) => {
    const params = new URLSearchParams({ q: query, ...filters })
    const response = await api.get(`/logs/search?${params}`)
    return response.data
  },

  // Export logs
  export: async (format, filters = {}) => {
    const params = new URLSearchParams(filters)
    const response = await api.get(`/logs/export/${format}?${params}`, {
      responseType: 'blob'
    })
    
    // Create download link
    const blob = new Blob([response.data])
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `logs-export-${new Date().toISOString().split('T')[0]}.${format}`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(url)
    
    return { success: true }
  }
}

export { api }