import { useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDropzone } from 'react-dropzone'
import toast from 'react-hot-toast'
import {
  CloudArrowUpIcon,
  DocumentIcon,
  XMarkIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  InformationCircleIcon
} from '@heroicons/react/24/outline'

import { logService } from '../services/api'
import { validateFile, formatFileSize } from '../utils/helpers'
import LoadingSpinner from '../components/LoadingSpinner'

function Upload() {
  const navigate = useNavigate()
  const [uploadState, setUploadState] = useState('idle') // idle, uploading, success, error
  const [uploadResult, setUploadResult] = useState(null)
  const [selectedFile, setSelectedFile] = useState(null)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [metadata, setMetadata] = useState({
    description: '',
    environment: '',
    tags: ''
  })

  const onDrop = useCallback((acceptedFiles, rejectedFiles) => {
    // Handle rejected files
    if (rejectedFiles.length > 0) {
      rejectedFiles.forEach(rejection => {
        rejection.errors.forEach(error => {
          toast.error(error.message)
        })
      })
    }

    // Handle accepted files
    if (acceptedFiles.length > 0) {
      const file = acceptedFiles[0]
      const validation = validateFile(file)
      
      if (!validation.isValid) {
        validation.errors.forEach(error => toast.error(error))
        return
      }

      setSelectedFile(file)
      setUploadState('idle')
      setUploadResult(null)
    }
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    maxFiles: 1,
    maxSize: 5 * 1024 * 1024, // 5MB
    accept: {
      'text/plain': ['.log', '.txt'],
      'application/json': ['.json'],
      'text/*': []
    }
  })

  const handleUpload = async () => {
    if (!selectedFile) {
      toast.error('Please select a file first')
      return
    }

    try {
      setUploadState('uploading')
      setUploadProgress(0)

      const result = await logService.upload(selectedFile, metadata)

      setUploadResult(result)

      if (result.success) {
        setUploadState('success')
        toast.success('Log file uploaded and analyzed successfully!')
      } else {
        setUploadState('error')
        if (result.isDuplicate) {
          toast.error('This log file appears to be a duplicate')
        } else {
          toast.error(result.message || 'Upload failed')
        }
      }
    } catch (error) {
      console.error('Upload failed:', error)
      setUploadState('error')
      setUploadResult({ 
        success: false, 
        message: error.response?.data?.error || 'Upload failed. Please try again.' 
      })
      toast.error('Upload failed. Please try again.')
    }
  }

  const resetUpload = () => {
    setSelectedFile(null)
    setUploadState('idle')
    setUploadResult(null)
    setUploadProgress(0)
    setMetadata({
      description: '',
      environment: '',
      tags: ''
    })
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Upload Log File</h1>
        <p className="text-gray-600 mt-2">
          Upload your error log files for AI-powered analysis and insights
        </p>
      </div>

      {/* Upload Form */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* File Upload Section */}
        <div className="space-y-6">
          <div className="card">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Select Log File</h3>
            
            {/* Dropzone */}
            <div
              {...getRootProps()}
              className={`upload-dropzone border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-all duration-300 ${
                isDragActive ? 'dragover' : 'border-gray-300 hover:border-gray-400'
              } ${selectedFile ? 'border-green-300 bg-green-50' : ''}`}
            >
              <input {...getInputProps()} />
              
              {selectedFile ? (
                <div className="space-y-3">
                  <CheckCircleIcon className="h-12 w-12 text-green-500 mx-auto" />
                  <div>
                    <p className="text-lg font-medium text-gray-900">{selectedFile.name}</p>
                    <p className="text-sm text-gray-500">{formatFileSize(selectedFile.size)}</p>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      setSelectedFile(null)
                    }}
                    className="btn-secondary"
                  >
                    <XMarkIcon className="h-4 w-4 mr-2" />
                    Remove File
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <CloudArrowUpIcon className="h-12 w-12 text-gray-400 mx-auto" />
                  <div>
                    <p className="text-lg font-medium text-gray-900">
                      {isDragActive ? 'Drop the file here' : 'Drag & drop your log file'}
                    </p>
                    <p className="text-sm text-gray-500">
                      or <span className="text-primary-600 font-medium">browse</span> to choose a file
                    </p>
                  </div>
                  <p className="text-xs text-gray-400">
                    Supports .log, .txt, .json files up to 5MB
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Metadata Section */}
          <div className="card">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Additional Information (Optional)</h3>
            
            <div className="space-y-4">
              <div>
                <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-1">
                  Description
                </label>
                <textarea
                  id="description"
                  rows={3}
                  className="input-field"
                  placeholder="Brief description of the issue or context..."
                  value={metadata.description}
                  onChange={(e) => setMetadata({ ...metadata, description: e.target.value })}
                />
              </div>

              <div>
                <label htmlFor="environment" className="block text-sm font-medium text-gray-700 mb-1">
                  Environment
                </label>
                <select
                  id="environment"
                  className="input-field"
                  value={metadata.environment}
                  onChange={(e) => setMetadata({ ...metadata, environment: e.target.value })}
                >
                  <option value="">Select environment</option>
                  <option value="development">Development</option>
                  <option value="testing">Testing</option>
                  <option value="staging">Staging</option>
                  <option value="production">Production</option>
                </select>
              </div>

              <div>
                <label htmlFor="tags" className="block text-sm font-medium text-gray-700 mb-1">
                  Tags
                </label>
                <input
                  id="tags"
                  type="text"
                  className="input-field"
                  placeholder="e.g., database, authentication, api"
                  value={metadata.tags}
                  onChange={(e) => setMetadata({ ...metadata, tags: e.target.value })}
                />
                <p className="text-xs text-gray-500 mt-1">Comma-separated tags for categorization</p>
              </div>
            </div>
          </div>
        </div>

        {/* Upload Status and Results */}
        <div className="space-y-6">
          {/* Upload Controls */}
          <div className="card">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Upload & Analysis</h3>
            
            <div className="space-y-4">
              <button
                onClick={handleUpload}
                disabled={!selectedFile || uploadState === 'uploading'}
                className={`w-full btn-primary ${
                  !selectedFile || uploadState === 'uploading' 
                    ? 'opacity-50 cursor-not-allowed' 
                    : ''
                }`}
              >
                {uploadState === 'uploading' ? (
                  <>
                    <LoadingSpinner size="sm" className="mr-2" />
                    Analyzing Log...
                  </>
                ) : (
                  <>
                    <CloudArrowUpIcon className="h-5 w-5 mr-2" />
                    Upload & Analyze
                  </>
                )}
              </button>

              {uploadState === 'uploading' && (
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-primary-500 h-2 rounded-full transition-all duration-300 progress-bar"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              )}

              {selectedFile && uploadState === 'idle' && (
                <button
                  onClick={resetUpload}
                  className="w-full btn-secondary"
                >
                  <XMarkIcon className="h-5 w-5 mr-2" />
                  Clear Selection
                </button>
              )}
            </div>
          </div>

          {/* Upload Result */}
          {uploadResult && (
            <div className="card">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                {uploadResult.success ? 'Analysis Complete' : 'Upload Result'}
              </h3>

              {uploadResult.success ? (
                <div className="space-y-4">
                  <div className="flex items-center text-green-600">
                    <CheckCircleIcon className="h-5 w-5 mr-2" />
                    <span className="font-medium">Upload successful!</span>
                  </div>

                  <div className="bg-green-50 p-4 rounded-lg space-y-2">
                    <div className="text-sm">
                      <span className="font-medium">File:</span> {uploadResult.filename}
                    </div>
                    <div className="text-sm">
                      <span className="font-medium">Size:</span> {formatFileSize(uploadResult.fileSize)}
                    </div>
                    {uploadResult.redactionReport?.totalRedactions > 0 && (
                      <div className="text-sm">
                        <span className="font-medium">Data Redacted:</span> {uploadResult.redactionReport.totalRedactions} items
                      </div>
                    )}
                    {uploadResult.analysis?.severityRating && (
                      <div className="text-sm">
                        <span className="font-medium">Severity:</span> {uploadResult.analysis.severityRating}
                      </div>
                    )}
                  </div>

                  <div className="flex space-x-3">
                    <button
                      onClick={() => navigate(`/log/${uploadResult.logId}`)}
                      className="btn-primary flex-1"
                    >
                      View Analysis
                    </button>
                    <button
                      onClick={resetUpload}
                      className="btn-secondary"
                    >
                      Upload Another
                    </button>
                  </div>
                </div>
              ) : uploadResult.isDuplicate ? (
                <div className="space-y-4">
                  <div className="flex items-center text-yellow-600">
                    <ExclamationTriangleIcon className="h-5 w-5 mr-2" />
                    <span className="font-medium">Duplicate Detected</span>
                  </div>

                  <div className="bg-yellow-50 p-4 rounded-lg">
                    <p className="text-sm text-gray-700 mb-2">{uploadResult.message}</p>
                    
                    {uploadResult.duplicateInfo?.originalLog && (
                      <div className="text-sm space-y-1">
                        <div>
                          <span className="font-medium">Original upload:</span> {uploadResult.duplicateInfo.originalLog.filename}
                        </div>
                        <div>
                          <span className="font-medium">Upload time:</span> {new Date(uploadResult.duplicateInfo.originalLog.upload_time).toLocaleString()}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex space-x-3">
                    {uploadResult.duplicateInfo?.originalLog && (
                      <button
                        onClick={() => navigate(`/log/${uploadResult.duplicateInfo.originalLog.id}`)}
                        className="btn-primary flex-1"
                      >
                        View Original Analysis
                      </button>
                    )}
                    <button
                      onClick={resetUpload}
                      className="btn-secondary"
                    >
                      Upload Different File
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center text-red-600">
                    <XMarkIcon className="h-5 w-5 mr-2" />
                    <span className="font-medium">Upload Failed</span>
                  </div>

                  <div className="bg-red-50 p-4 rounded-lg">
                    <p className="text-sm text-gray-700">{uploadResult.message}</p>
                  </div>

                  <button
                    onClick={resetUpload}
                    className="w-full btn-secondary"
                  >
                    Try Again
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Upload Guidelines */}
          <div className="card bg-blue-50 border-blue-200">
            <div className="flex items-start">
              <InformationCircleIcon className="h-5 w-5 text-blue-500 mr-3 mt-0.5 flex-shrink-0" />
              <div>
                <h4 className="font-medium text-blue-900 mb-2">Upload Guidelines</h4>
                <ul className="text-sm text-blue-800 space-y-1">
                  <li>• Maximum file size: 5MB</li>
                  <li>• Supported formats: .log, .txt, .json</li>
                  <li>• Sensitive data will be automatically redacted</li>
                  <li>• AI analysis typically takes 10-30 seconds</li>
                  <li>• Duplicate files are automatically detected</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Upload