import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  DocumentTextIcon,
  ExclamationTriangleIcon,
  ClockIcon,
  ServerIcon,
  ChartBarIcon,
  EyeIcon,
  ArrowPathIcon
} from '@heroicons/react/24/outline'

import { logService } from '../services/api'
import { formatFileSize, formatRelativeTime, getSeverityColor, getSeverityIcon } from '../utils/helpers'
import LoadingSpinner from '../components/LoadingSpinner'

function Dashboard() {
  const [stats, setStats] = useState(null)
  const [recentLogs, setRecentLogs] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    loadDashboardData()
  }, [])

  const loadDashboardData = async () => {
    try {
      setIsLoading(true)
      setError(null)

      const [statsResponse, logsResponse] = await Promise.all([
        logService.getDashboardStats(),
        logService.getAll(1, 10)
      ])

      if (statsResponse.success) {
        setStats(statsResponse.data)
      }

      if (logsResponse.success) {
        setRecentLogs(logsResponse.data.logs)
      }
    } catch (error) {
      console.error('Failed to load dashboard data:', error)
      setError('Failed to load dashboard data. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-16">
        <LoadingSpinner size="lg" />
        <span className="ml-3 text-gray-600">Loading dashboard...</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="text-center py-16">
        <ExclamationTriangleIcon className="h-12 w-12 text-red-500 mx-auto mb-4" />
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Error Loading Dashboard</h2>
        <p className="text-gray-600 mb-4">{error}</p>
        <button onClick={loadDashboardData} className="btn-primary">
          <ArrowPathIcon className="h-4 w-4 mr-2" />
          Retry
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-600 mt-2">
          Monitor your log analysis activity and system performance
        </p>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Logs"
          value={stats?.totalLogs || 0}
          icon={DocumentTextIcon}
          color="blue"
          description="Files uploaded"
        />
        <StatCard
          title="Analyzed Logs"
          value={stats?.analyzedLogs || 0}
          icon={ChartBarIcon}
          color="green"
          description="AI analysis completed"
        />
        <StatCard
          title="Critical Issues"
          value={stats?.criticalIssues || 0}
          icon={ExclamationTriangleIcon}
          color="red"
          description="Require immediate attention"
        />
        <StatCard
          title="Cache Efficiency"
          value={`${stats?.cacheStats?.cacheHitRate || 0}%`}
          icon={ServerIcon}
          color="purple"
          description="AI response cache hits"
        />
      </div>

      {/* Severity Breakdown */}
      {stats?.severityBreakdown && Object.keys(stats.severityBreakdown).length > 0 && (
        <div className="card">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Issue Severity Distribution</h3>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {Object.entries(stats.severityBreakdown).map(([severity, count]) => (
              <div key={severity} className="text-center">
                <div className={`inline-flex items-center justify-center w-12 h-12 rounded-lg mb-2 ${getSeverityColor(severity)}`}>
                  <span className="text-lg">{getSeverityIcon(severity)}</span>
                </div>
                <div className="text-2xl font-bold text-gray-900">{count}</div>
                <div className="text-sm text-gray-500 capitalize">{severity}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Logs */}
      <div className="card">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-medium text-gray-900">Recent Log Files</h3>
          <Link to="/upload" className="btn-primary">
            Upload New Log
          </Link>
        </div>

        {recentLogs.length === 0 ? (
          <div className="text-center py-8">
            <DocumentTextIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h4 className="text-lg font-medium text-gray-900 mb-2">No logs uploaded yet</h4>
            <p className="text-gray-600 mb-4">
              Start by uploading your first log file to begin analysis
            </p>
            <Link to="/upload" className="btn-primary">
              Upload Log File
            </Link>
          </div>
        ) : (
          <div className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      File
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Size
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Severity
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Uploaded
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {recentLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-gray-50 transition-colors duration-150">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <DocumentTextIcon className="h-5 w-5 text-gray-400 mr-3" />
                          <div>
                            <div className="text-sm font-medium text-gray-900">
                              {log.filename}
                            </div>
                            {log.issue_type && (
                              <div className="text-sm text-gray-500">
                                {log.issue_type}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {formatFileSize(log.file_size)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {log.severity_rating ? (
                          <span className={`badge ${getSeverityColor(log.severity_rating)}`}>
                            {log.severity_rating}
                          </span>
                        ) : (
                          <span className="text-sm text-gray-400">
                            Not analyzed
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center text-sm text-gray-500">
                          <ClockIcon className="h-4 w-4 mr-1" />
                          {formatRelativeTime(log.upload_time)}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <Link
                          to={`/log/${log.id}`}
                          className="text-primary-600 hover:text-primary-900 flex items-center"
                        >
                          <EyeIcon className="h-4 w-4 mr-1" />
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Cache Statistics */}
      {stats?.cacheStats && (
        <div className="card">
          <h3 className="text-lg font-medium text-gray-900 mb-4">AI Cache Performance</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-900">
                {stats.cacheStats.totalEntries}
              </div>
              <div className="text-sm text-gray-500">Cache Entries</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-900">
                {stats.cacheStats.totalHits}
              </div>
              <div className="text-sm text-gray-500">Total Cache Hits</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-900">
                {stats.cacheStats.avgHitsPerEntry}
              </div>
              <div className="text-sm text-gray-500">Avg Hits per Entry</div>
            </div>
          </div>
        </div>
      )}

      {/* Quick Actions */}
      <div className="card">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Quick Actions</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Link to="/upload" className="group block p-4 border border-gray-200 rounded-lg hover:border-primary-300 hover:bg-primary-50 transition-all duration-200">
            <DocumentTextIcon className="h-8 w-8 text-primary-500 mb-2" />
            <h4 className="font-medium text-gray-900">Upload Log</h4>
            <p className="text-sm text-gray-600">
              Upload and analyze a new log file
            </p>
          </Link>
          
          <button 
            onClick={loadDashboardData} 
            className="group block p-4 border border-gray-200 rounded-lg hover:border-green-300 hover:bg-green-50 transition-all duration-200 text-left"
          >
            <ArrowPathIcon className="h-8 w-8 text-green-500 mb-2" />
            <h4 className="font-medium text-gray-900">Refresh Data</h4>
            <p className="text-sm text-gray-600">
              Reload dashboard statistics
            </p>
          </button>
          
          <Link to="/settings" className="group block p-4 border border-gray-200 rounded-lg hover:border-purple-300 hover:bg-purple-50 transition-all duration-200">
            <ServerIcon className="h-8 w-8 text-purple-500 mb-2" />
            <h4 className="font-medium text-gray-900">Settings</h4>
            <p className="text-sm text-gray-600">
              Configure analysis preferences
            </p>
          </Link>
        </div>
      </div>
    </div>
  )
}

function StatCard({ title, value, icon: Icon, color, description }) {
  const colorClasses = {
    blue: 'text-blue-500 bg-blue-50',
    green: 'text-green-500 bg-green-50',
    red: 'text-red-500 bg-red-50',
    purple: 'text-purple-500 bg-purple-50',
    yellow: 'text-yellow-500 bg-yellow-50',
  }

  return (
    <div className="card">
      <div className="flex items-center">
        <div className={`p-3 rounded-lg ${colorClasses[color]}`}>
          <Icon className="h-6 w-6" />
        </div>
        <div className="ml-4">
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="text-2xl font-semibold text-gray-900">{value}</p>
          {description && (
            <p className="text-xs text-gray-500">{description}</p>
          )}
        </div>
      </div>
    </div>
  )
}

export default Dashboard