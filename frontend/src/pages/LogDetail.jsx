import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  ArrowLeftIcon,
  DocumentTextIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  ClockIcon,
  ServerIcon,
  EyeIcon,
  EyeSlashIcon,
  DocumentDuplicateIcon,
  ArrowPathIcon,
  TrashIcon
} from '@heroicons/react/24/outline'

import { logService } from '../services/api'
import { formatFileSize, formatDate, getSeverityColor, getSeverityIcon, copyToClipboard, parseLogContent } from '../utils/helpers'
import LoadingSpinner from '../components/LoadingSpinner'

function LogDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [log, setLog] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isReanalyzing, setIsReanalyzing] = useState(false)
  const [showOriginalContent, setShowOriginalContent] = useState(false)
  const [activeTab, setActiveTab] = useState('analysis')

  useEffect(() => {
    loadLogDetail()
  }, [id])

  const loadLogDetail = async () => {
    try {
      setIsLoading(true)
      setError(null)

      const response = await logService.getById(id)
      
      if (response.success) {
        setLog(response.data)
      } else {
        setError('Log not found')
      }
    } catch (error) {
      console.error('Failed to load log detail:', error)
      if (error.response?.status === 404) {
        setError('Log not found')
      } else {
        setError('Failed to load log details. Please try again.')
      }
    } finally {
      setIsLoading(false)
    }
  }

  const handleReanalyze = async () => {
    try {
      setIsReanalyzing(true)
      
      const response = await logService.reanalyze(id)
      
      if (response.success) {
        // Update the log data with new analysis
        setLog(prevLog => ({
          ...prevLog,
          ...response.data,
          analysis: response.data
        }))
        toast.success('Log reanalyzed successfully!')
      }
    } catch (error) {
      console.error('Reanalysis failed:', error)
      toast.error('Failed to reanalyze log. Please try again.')
    } finally {
      setIsReanalyzing(false)
    }
  }

  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to delete this log? This action cannot be undone.')) {
      return
    }

    try {
      await logService.delete(id)
      toast.success('Log deleted successfully')
      navigate('/dashboard')
    } catch (error) {
      console.error('Delete failed:', error)
      toast.error('Failed to delete log. Please try again.')
    }
  }

  const handleCopy = async (text, label) => {
    const success = await copyToClipboard(text)
    if (success) {
      toast.success(`${label} copied to clipboard!`)
    } else {
      toast.error('Failed to copy to clipboard')
    }
  }

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-16">
        <LoadingSpinner size="lg" />
        <span className="ml-3 text-gray-600">Loading log details...</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="text-center py-16">
        <ExclamationTriangleIcon className="h-12 w-12 text-red-500 mx-auto mb-4" />
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Error Loading Log</h2>
        <p className="text-gray-600 mb-4">{error}</p>
        <div className="space-x-4">
          <button onClick={loadLogDetail} className="btn-primary">
            Retry
          </button>
          <Link to="/dashboard" className="btn-secondary">
            Back to Dashboard
          </Link>
        </div>
      </div>
    )
  }

  if (!log) {
    return (
      <div className="text-center py-16">
        <DocumentTextIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Log Not Found</h2>
        <p className="text-gray-600 mb-4">The requested log file could not be found.</p>
        <Link to="/dashboard" className="btn-primary">
          Back to Dashboard
        </Link>
      </div>
    )
  }

  const parsedContent = parseLogContent(log.sanitized_content)
  const metadata = log.metadata ? JSON.parse(log.metadata) : {}
  const analysis = log.analysis || (log.ai_response ? JSON.parse(log.ai_response) : null)

  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <button
            onClick={() => navigate(-1)}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ArrowLeftIcon className="h-5 w-5" />
          </button>
          
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center">
              <DocumentTextIcon className="h-6 w-6 mr-2" />
              {log.filename}
            </h1>
            <p className="text-gray-600 flex items-center mt-1">
              <ClockIcon className="h-4 w-4 mr-1" />
              Uploaded {formatDate(log.upload_time)}
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={handleReanalyze}
            disabled={isReanalyzing}
            className="btn-secondary"
          >
            {isReanalyzing ? (
              <>
                <LoadingSpinner size="sm" className="mr-2" />
                Reanalyzing...
              </>
            ) : (
              <>
                <ArrowPathIcon className="h-4 w-4 mr-2" />
                Reanalyze
              </>
            )}
          </button>
          
          <button
            onClick={handleDelete}
            className="btn-danger"
          >
            <TrashIcon className="h-4 w-4 mr-2" />
            Delete
          </button>
        </div>
      </div>

      {/* File Info */}
      <div className="card">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-900">{formatFileSize(log.file_size)}</div>
            <div className="text-sm text-gray-500">File Size</div>
          </div>
          
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-900 flex items-center justify-center">
              {analysis?.severityRating ? (
                <>
                  {getSeverityIcon(analysis.severityRating)}
                  <span className="ml-1">{analysis.severityRating}</span>
                </>
              ) : (
                <span className="text-gray-400">N/A</span>
              )}
            </div>
            <div className="text-sm text-gray-500">Severity</div>
          </div>
          
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-900">
              {metadata.redactionReport?.totalRedactions || 0}
            </div>
            <div className="text-sm text-gray-500">Items Redacted</div>
          </div>
          
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-900 flex items-center justify-center">
              {analysis ? (
                <CheckCircleIcon className="h-6 w-6 text-green-500" />
              ) : (
                <ExclamationTriangleIcon className="h-6 w-6 text-yellow-500" />
              )}
            </div>
            <div className="text-sm text-gray-500">
              {analysis ? 'Analyzed' : 'Pending Analysis'}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          {[
            { id: 'analysis', name: 'AI Analysis', icon: ServerIcon },
            { id: 'content', name: 'Log Content', icon: DocumentTextIcon },
            { id: 'details', name: 'Details', icon: EyeIcon }
          ].map((tab) => {
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === tab.id
                    ? 'border-primary-500 text-primary-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <Icon className="h-4 w-4 mr-2" />
                {tab.name}
              </button>
            )
          })}
        </nav>
      </div>

      {/* Tab Content */}
      {activeTab === 'analysis' && (
        <div className="space-y-6">
          {analysis ? (
            <>
              {/* Main Analysis */}
              <div className="card">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-medium text-gray-900">AI Analysis Results</h3>
                  {analysis.severityRating && (
                    <span className={`badge ${getSeverityColor(analysis.severityRating)}`}>
                      {analysis.severityRating}
                    </span>
                  )}
                </div>

                <div className="space-y-6">
                  <div>
                    <h4 className="font-medium text-gray-900 mb-2">Issue Type</h4>
                    <p className="text-gray-700">{analysis.issueType}</p>
                  </div>

                  <div>
                    <h4 className="font-medium text-gray-900 mb-2">Root Cause</h4>
                    <p className="text-gray-700 whitespace-pre-line">{analysis.rootCause}</p>
                  </div>

                  <div>
                    <h4 className="font-medium text-gray-900 mb-2">Suggested Fix</h4>
                    <div className="bg-blue-50 p-4 rounded-lg">
                      <p className="text-gray-700 whitespace-pre-line">{analysis.suggestedFix}</p>
                    </div>
                    <button
                      onClick={() => handleCopy(analysis.suggestedFix, 'Suggested fix')}
                      className="mt-2 btn-secondary text-xs"
                    >
                      <DocumentDuplicateIcon className="h-3 w-3 mr-1" />
                      Copy
                    </button>
                  </div>
                </div>
              </div>

              {/* Additional Analysis Details */}
              {(analysis.affectedComponents || analysis.nextSteps || analysis.preventionTips) && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {analysis.affectedComponents && (
                    <div className="card">
                      <h4 className="font-medium text-gray-900 mb-3">Affected Components</h4>
                      <ul className="space-y-1">
                        {analysis.affectedComponents.map((component, index) => (
                          <li key={index} className="text-sm text-gray-600 flex items-center">
                            <span className="w-2 h-2 bg-red-400 rounded-full mr-2 flex-shrink-0"></span>
                            {component}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {analysis.nextSteps && (
                    <div className="card">
                      <h4 className="font-medium text-gray-900 mb-3">Next Steps</h4>
                      <ol className="space-y-1">
                        {analysis.nextSteps.map((step, index) => (
                          <li key={index} className="text-sm text-gray-600 flex items-start">
                            <span className="inline-flex items-center justify-center w-5 h-5 bg-blue-100 text-blue-800 rounded-full text-xs font-medium mr-2 mt-0.5 flex-shrink-0">
                              {index + 1}
                            </span>
                            {step}
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}

                  {analysis.preventionTips && (
                    <div className="card">
                      <h4 className="font-medium text-gray-900 mb-3">Prevention Tips</h4>
                      <ul className="space-y-1">
                        {analysis.preventionTips.map((tip, index) => (
                          <li key={index} className="text-sm text-gray-600 flex items-start">
                            <span className="w-2 h-2 bg-green-400 rounded-full mr-2 mt-2 flex-shrink-0"></span>
                            {tip}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* Analysis Metadata */}
              {analysis.metadata && (
                <div className="card bg-gray-50">
                  <h4 className="font-medium text-gray-900 mb-3">Analysis Metadata</h4>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    <div>
                      <span className="text-gray-500">Model:</span>
                      <div className="font-medium">{analysis.metadata.model}</div>
                    </div>
                    <div>
                      <span className="text-gray-500">Confidence:</span>
                      <div className="font-medium">{analysis.confidence}%</div>
                    </div>
                    <div>
                      <span className="text-gray-500">Cached:</span>
                      <div className="font-medium">{analysis.metadata.cached ? 'Yes' : 'No'}</div>
                    </div>
                    <div>
                      <span className="text-gray-500">Timestamp:</span>
                      <div className="font-medium">{formatDate(analysis.metadata.timestamp)}</div>
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="card text-center py-8">
              <ExclamationTriangleIcon className="h-12 w-12 text-yellow-500 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Analysis Available</h3>
              <p className="text-gray-600 mb-4">
                This log hasn't been analyzed yet or analysis failed.
              </p>
              <button
                onClick={handleReanalyze}
                disabled={isReanalyzing}
                className="btn-primary"
              >
                {isReanalyzing ? (
                  <>
                    <LoadingSpinner size="sm" className="mr-2" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <ServerIcon className="h-4 w-4 mr-2" />
                    Analyze Now
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {activeTab === 'content' && (
        <div className="space-y-6">
          {/* Content Controls */}
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-4">
              <button
                onClick={() => setShowOriginalContent(!showOriginalContent)}
                className="btn-secondary flex items-center"
              >
                {showOriginalContent ? (
                  <>
                    <EyeSlashIcon className="h-4 w-4 mr-2" />
                    Show Sanitized
                  </>
                ) : (
                  <>
                    <EyeIcon className="h-4 w-4 mr-2" />
                    Show Original
                  </>
                )}
              </button>
              
              {showOriginalContent && (
                <div className="text-sm text-yellow-600 flex items-center">
                  <ExclamationTriangleIcon className="h-4 w-4 mr-1" />
                  May contain sensitive data
                </div>
              )}
            </div>

            <button
              onClick={() => handleCopy(showOriginalContent ? log.original_content : log.sanitized_content, 'Log content')}
              className="btn-secondary"
            >
              <DocumentDuplicateIcon className="h-4 w-4 mr-2" />
              Copy Content
            </button>
          </div>

          {/* Log Content */}
          <div className="card p-0">
            <div className="bg-gray-50 px-4 py-2 border-b border-gray-200">
              <h3 className="font-medium text-gray-900">
                {showOriginalContent ? 'Original Content' : 'Sanitized Content'}
              </h3>
            </div>
            
            <div className="max-h-96 overflow-y-auto">
              <div className="code-block rounded-none m-0">
                {parsedContent.map((line) => (
                  <div
                    key={line.number}
                    className={`flex ${
                      line.isError ? 'bg-red-900/20' : 
                      line.isWarning ? 'bg-yellow-900/20' : 
                      line.isInfo ? 'bg-blue-900/20' : ''
                    }`}
                  >
                    <span className="text-gray-500 select-none w-12 text-right mr-4 flex-shrink-0">
                      {line.number}
                    </span>
                    <span className="whitespace-pre-wrap break-all">
                      {showOriginalContent 
                        ? log.original_content.split('\n')[line.number - 1] || line.content
                        : line.content
                      }
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'details' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* File Metadata */}
          <div className="card">
            <h3 className="text-lg font-medium text-gray-900 mb-4">File Information</h3>
            
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-gray-500">Filename:</span>
                <span className="font-medium">{log.filename}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Size:</span>
                <span className="font-medium">{formatFileSize(log.file_size)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Upload Time:</span>
                <span className="font-medium">{formatDate(log.upload_time)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Content Hash:</span>
                <span className="font-mono text-xs bg-gray-100 px-2 py-1 rounded">
                  {log.content_hash.substring(0, 16)}...
                </span>
              </div>
            </div>
          </div>

          {/* Redaction Report */}
          {metadata.redactionReport && (
            <div className="card">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Data Redaction Report</h3>
              
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-gray-500">Total Redactions:</span>
                  <span className="font-medium">{metadata.redactionReport.totalRedactions}</span>
                </div>
                
                {Object.entries(metadata.redactionReport.categories || {}).map(([category, count]) => (
                  <div key={category} className="flex justify-between text-sm">
                    <span className="text-gray-500 capitalize">{category.replace(/([A-Z])/g, ' $1')}:</span>
                    <span>{count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Analysis Timeline */}
          {log.analysis_time && (
            <div className="card">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Analysis Timeline</h3>
              
              <div className="space-y-3">
                <div className="flex items-center">
                  <div className="w-2 h-2 bg-blue-500 rounded-full mr-3"></div>
                  <div>
                    <div className="text-sm font-medium">File Uploaded</div>
                    <div className="text-xs text-gray-500">{formatDate(log.upload_time)}</div>
                  </div>
                </div>
                
                <div className="flex items-center">
                  <div className="w-2 h-2 bg-green-500 rounded-full mr-3"></div>
                  <div>
                    <div className="text-sm font-medium">Analysis Completed</div>
                    <div className="text-xs text-gray-500">{formatDate(log.analysis_time)}</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Additional Metadata */}
          {(metadata.description || metadata.environment || metadata.tags) && (
            <div className="card">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Additional Information</h3>
              
              <div className="space-y-3">
                {metadata.description && (
                  <div>
                    <span className="text-gray-500 block">Description:</span>
                    <span className="text-sm">{metadata.description}</span>
                  </div>
                )}
                
                {metadata.environment && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">Environment:</span>
                    <span className="font-medium capitalize">{metadata.environment}</span>
                  </div>
                )}
                
                {metadata.tags && (
                  <div>
                    <span className="text-gray-500 block">Tags:</span>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {metadata.tags.split(',').map((tag, index) => (
                        <span key={index} className="badge bg-gray-100 text-gray-800">
                          {tag.trim()}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default LogDetail