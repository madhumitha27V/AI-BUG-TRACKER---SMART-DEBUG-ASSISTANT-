// Utility functions for the frontend

/**
 * Format file size in human readable format
 */
export const formatFileSize = (bytes) => {
  if (bytes === 0) return '0 Bytes'
  
  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

/**
 * Format date to relative time (e.g., "2 hours ago")
 */
export const formatRelativeTime = (dateString) => {
  const date = new Date(dateString)
  const now = new Date()
  const diffInSeconds = Math.floor((now - date) / 1000)
  
  if (diffInSeconds < 60) {
    return 'Just now'
  } else if (diffInSeconds < 3600) {
    const minutes = Math.floor(diffInSeconds / 60)
    return `${minutes} minute${minutes !== 1 ? 's' : ''} ago`
  } else if (diffInSeconds < 86400) {
    const hours = Math.floor(diffInSeconds / 3600)
    return `${hours} hour${hours !== 1 ? 's' : ''} ago`
  } else if (diffInSeconds < 2592000) {
    const days = Math.floor(diffInSeconds / 86400)
    return `${days} day${days !== 1 ? 's' : ''} ago`
  } else {
    return date.toLocaleDateString()
  }
}

/**
 * Format date to readable string
 */
export const formatDate = (dateString) => {
  return new Date(dateString).toLocaleString()
}

/**
 * Get severity color class
 */
export const getSeverityColor = (severity) => {
  switch (severity?.toLowerCase()) {
    case 'critical':
      return 'badge-critical'
    case 'high':
      return 'badge-high'
    case 'medium':
      return 'badge-medium'
    case 'low':
      return 'badge-low'
    default:
      return 'badge-medium'
  }
}

/**
 * Get severity icon
 */
export const getSeverityIcon = (severity) => {
  switch (severity?.toLowerCase()) {
    case 'critical':
      return '🔴'
    case 'high':
      return '🟡'
    case 'medium':
      return '🟠'
    case 'low':
      return '🟢'
    default:
      return '⚪'
  }
}

/**
 * Truncate text with ellipsis
 */
export const truncateText = (text, maxLength) => {
  if (!text) return ''
  if (text.length <= maxLength) return text
  return text.substring(0, maxLength) + '...'
}

/**
 * Copy text to clipboard
 */
export const copyToClipboard = async (text) => {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch (error) {
    // Fallback for older browsers
    const textArea = document.createElement('textarea')
    textArea.value = text
    textArea.style.position = 'fixed'
    textArea.style.left = '-999999px'
    textArea.style.top = '-999999px'
    document.body.appendChild(textArea)
    textArea.focus()
    textArea.select()
    
    try {
      document.execCommand('copy')
      document.body.removeChild(textArea)
      return true
    } catch (error) {
      document.body.removeChild(textArea)
      return false
    }
  }
}

/**
 * Validate file type and size
 */
export const validateFile = (file) => {
  const allowedTypes = ['.log', '.txt', '.json']
  const maxSize = 5 * 1024 * 1024 // 5MB
  
  const errors = []
  
  // Check file type
  const extension = '.' + file.name.split('.').pop().toLowerCase()
  if (!allowedTypes.includes(extension) && !file.type.startsWith('text/')) {
    errors.push(`File type not allowed. Allowed types: ${allowedTypes.join(', ')}`)
  }
  
  // Check file size
  if (file.size > maxSize) {
    errors.push(`File too large. Maximum size is ${formatFileSize(maxSize)}`)
  }
  
  // Check if file is empty
  if (file.size === 0) {
    errors.push('File is empty')
  }
  
  return {
    isValid: errors.length === 0,
    errors
  }
}

/**
 * Debounce function
 */
export const debounce = (func, wait) => {
  let timeout
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout)
      func(...args)
    }
    clearTimeout(timeout)
    timeout = setTimeout(later, wait)
  }
}

/**
 * Generate a unique ID
 */
export const generateId = () => {
  return Math.random().toString(36).substr(2, 9)
}

/**
 * Check if string is JSON
 */
export const isJSON = (str) => {
  try {
    JSON.parse(str)
    return true
  } catch (e) {
    return false
  }
}

/**
 * Parse log content for better display
 */
export const parseLogContent = (content) => {
  if (!content) return []
  
  // Split by lines and filter out empty lines
  const lines = content.split('\n').filter(line => line.trim())
  
  return lines.map((line, index) => ({
    number: index + 1,
    content: line,
    isError: /error|exception|failed|fatal/i.test(line),
    isWarning: /warn|warning/i.test(line),
    isInfo: /info|information/i.test(line),
    timestamp: extractTimestamp(line)
  }))
}

/**
 * Extract timestamp from log line
 */
const extractTimestamp = (line) => {
  // Common timestamp patterns
  const patterns = [
    /\d{4}-\d{2}-\d{2}[\sT]\d{2}:\d{2}:\d{2}(\.\d{3,6})?([+-]\d{2}:?\d{2}|Z)?/,
    /\d{2}\/\d{2}\/\d{4}\s\d{2}:\d{2}:\d{2}/,
    /\d{2}-\d{2}-\d{4}\s\d{2}:\d{2}:\d{2}/
  ]
  
  for (const pattern of patterns) {
    const match = line.match(pattern)
    if (match) {
      return match[0]
    }
  }
  
  return null
}

/**
 * Calculate upload progress percentage
 */
export const calculateProgress = (loaded, total) => {
  return Math.round((loaded * 100) / total)
}

/**
 * Local storage helpers
 */
export const storage = {
  get: (key, defaultValue = null) => {
    try {
      const item = localStorage.getItem(key)
      return item ? JSON.parse(item) : defaultValue
    } catch (error) {
      console.warn('Failed to parse localStorage item:', key, error)
      return defaultValue
    }
  },
  
  set: (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
      return true
    } catch (error) {
      console.warn('Failed to set localStorage item:', key, error)
      return false
    }
  },
  
  remove: (key) => {
    try {
      localStorage.removeItem(key)
      return true
    } catch (error) {
      console.warn('Failed to remove localStorage item:', key, error)
      return false
    }
  }
}

/**
 * Theme helpers
 */
export const theme = {
  getPreference: () => {
    return storage.get('theme', 'light')
  },
  
  setPreference: (themeName) => {
    return storage.set('theme', themeName)
  },
  
  applyTheme: (themeName) => {
    if (themeName === 'dark') {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
  }
}