import { useState, useEffect } from 'react'
import toast from 'react-hot-toast'
import {
  Cog6ToothIcon,
  KeyIcon,
  ServerIcon,
  ShieldCheckIcon,
  DocumentTextIcon,
  InformationCircleIcon
} from '@heroicons/react/24/outline'

import { storage } from '../utils/helpers'

function Settings() {
  const [settings, setSettings] = useState({
    apiKey: '',
    theme: 'light',
    autoAnalyze: true,
    retentionDays: 30,
    maxFileSize: 5,
    enableNotifications: true,
    redactionLevel: 'standard'
  })

  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    loadSettings()
  }, [])

  const loadSettings = () => {
    const savedSettings = {
      apiKey: storage.get('openai_api_key', ''),
      theme: storage.get('theme', 'light'),
      autoAnalyze: storage.get('auto_analyze', true),
      retentionDays: storage.get('retention_days', 30),
      maxFileSize: storage.get('max_file_size', 5),
      enableNotifications: storage.get('enable_notifications', true),
      redactionLevel: storage.get('redaction_level', 'standard')
    }
    setSettings(savedSettings)
  }

  const saveSettings = async () => {
    try {
      setIsSaving(true)
      
      // Save to localStorage
      storage.set('openai_api_key', settings.apiKey)
      storage.set('theme', settings.theme)
      storage.set('auto_analyze', settings.autoAnalyze)
      storage.set('retention_days', settings.retentionDays)
      storage.set('max_file_size', settings.maxFileSize)
      storage.set('enable_notifications', settings.enableNotifications)
      storage.set('redaction_level', settings.redactionLevel)
      
      toast.success('Settings saved successfully!')
    } catch (error) {
      console.error('Failed to save settings:', error)
      toast.error('Failed to save settings')
    } finally {
      setIsSaving(false)
    }
  }

  const handleInputChange = (field, value) => {
    setSettings(prev => ({ ...prev, [field]: value }))
  }

  const resetToDefaults = () => {
    if (window.confirm('Are you sure you want to reset all settings to defaults?')) {
      setSettings({
        apiKey: '',
        theme: 'light',
        autoAnalyze: true,
        retentionDays: 30,
        maxFileSize: 5,
        enableNotifications: true,
        redactionLevel: 'standard'
      })
      toast.success('Settings reset to defaults')
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900 flex items-center">
          <Cog6ToothIcon className="h-8 w-8 mr-3" />
          Settings
        </h1>
        <p className="text-gray-600 mt-2">
          Configure your log analyzer preferences and API settings
        </p>
      </div>

      {/* API Configuration */}
      <div className="card">
        <div className="flex items-center mb-6">
          <KeyIcon className="h-6 w-6 text-blue-500 mr-3" />
          <h3 className="text-lg font-medium text-gray-900">API Configuration</h3>
        </div>

        <div className="space-y-4">
          <div>
            <label htmlFor="apiKey" className="block text-sm font-medium text-gray-700 mb-2">
              OpenAI API Key
            </label>
            <div className="relative">
              <input
                id="apiKey"
                type="password"
                className="input-field pr-10"
                placeholder="sk-..."
                value={settings.apiKey}
                onChange={(e) => handleInputChange('apiKey', e.target.value)}
              />
              <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
                <ShieldCheckIcon className="h-5 w-5 text-gray-400" />
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Your API key is stored locally and never sent to our servers
            </p>
          </div>

          <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
            <div className="flex items-start">
              <InformationCircleIcon className="h-5 w-5 text-blue-500 mr-2 mt-0.5 flex-shrink-0" />
              <div className="text-sm">
                <h4 className="font-medium text-blue-900 mb-1">How to get an OpenAI API Key:</h4>
                <ol className="text-blue-800 space-y-1 list-decimal list-inside">
                  <li>Visit <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer" className="underline">platform.openai.com/api-keys</a></li>
                  <li>Sign in or create an OpenAI account</li>
                  <li>Click "Create new secret key"</li>
                  <li>Copy the key and paste it above</li>
                </ol>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Analysis Settings */}
      <div className="card">
        <div className="flex items-center mb-6">
          <ServerIcon className="h-6 w-6 text-green-500 mr-3" />
          <h3 className="text-lg font-medium text-gray-900">Analysis Settings</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="flex items-center">
              <input
                type="checkbox"
                className="rounded border-gray-300 text-primary-600 shadow-sm focus:border-primary-300 focus:ring focus:ring-primary-200 focus:ring-opacity-50"
                checked={settings.autoAnalyze}
                onChange={(e) => handleInputChange('autoAnalyze', e.target.checked)}
              />
              <span className="ml-2 text-sm text-gray-700">Auto-analyze uploaded logs</span>
            </label>
            <p className="text-xs text-gray-500 mt-1">
              Automatically start AI analysis when a file is uploaded
            </p>
          </div>

          <div>
            <label htmlFor="redactionLevel" className="block text-sm font-medium text-gray-700 mb-1">
              Data Redaction Level
            </label>
            <select
              id="redactionLevel"
              className="input-field"
              value={settings.redactionLevel}
              onChange={(e) => handleInputChange('redactionLevel', e.target.value)}
            >
              <option value="minimal">Minimal (API keys only)</option>
              <option value="standard">Standard (Recommended)</option>
              <option value="aggressive">Aggressive (Maximum security)</option>
            </select>
          </div>
        </div>
      </div>

      {/* File Management */}
      <div className="card">
        <div className="flex items-center mb-6">
          <DocumentTextIcon className="h-6 w-6 text-purple-500 mr-3" />
          <h3 className="text-lg font-medium text-gray-900">File Management</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label htmlFor="maxFileSize" className="block text-sm font-medium text-gray-700 mb-1">
              Maximum File Size (MB)
            </label>
            <input
              id="maxFileSize"
              type="number"
              min="1"
              max="50"
              className="input-field"
              value={settings.maxFileSize}
              onChange={(e) => handleInputChange('maxFileSize', parseInt(e.target.value) || 5)}
            />
            <p className="text-xs text-gray-500 mt-1">
              Maximum allowed file size for uploads
            </p>
          </div>

          <div>
            <label htmlFor="retentionDays" className="block text-sm font-medium text-gray-700 mb-1">
              Data Retention (Days)
            </label>
            <select
              id="retentionDays"
              className="input-field"
              value={settings.retentionDays}
              onChange={(e) => handleInputChange('retentionDays', parseInt(e.target.value))}
            >
              <option value={7}>7 days</option>
              <option value={30}>30 days</option>
              <option value={90}>90 days</option>
              <option value={365}>1 year</option>
              <option value={-1}>Never delete</option>
            </select>
          </div>
        </div>
      </div>

      {/* User Interface */}
      <div className="card">
        <div className="flex items-center mb-6">
          <Cog6ToothIcon className="h-6 w-6 text-orange-500 mr-3" />
          <h3 className="text-lg font-medium text-gray-900">User Interface</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label htmlFor="theme" className="block text-sm font-medium text-gray-700 mb-1">
              Theme
            </label>
            <select
              id="theme"
              className="input-field"
              value={settings.theme}
              onChange={(e) => handleInputChange('theme', e.target.value)}
            >
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="system">Follow System</option>
            </select>
          </div>

          <div>
            <label className="flex items-center">
              <input
                type="checkbox"
                className="rounded border-gray-300 text-primary-600 shadow-sm focus:border-primary-300 focus:ring focus:ring-primary-200 focus:ring-opacity-50"
                checked={settings.enableNotifications}
                onChange={(e) => handleInputChange('enableNotifications', e.target.checked)}
              />
              <span className="ml-2 text-sm text-gray-700">Enable notifications</span>
            </label>
            <p className="text-xs text-gray-500 mt-1">
              Show toast notifications for actions and errors
            </p>
          </div>
        </div>
      </div>

      {/* System Information */}
      <div className="card bg-gray-50 border-gray-200">
        <h3 className="text-lg font-medium text-gray-900 mb-4">System Information</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <div>
            <span className="text-gray-500">Application Version:</span>
            <div className="font-medium">1.0.0</div>
          </div>
          <div>
            <span className="text-gray-500">API Status:</span>
            <div className="font-medium text-green-600">Connected</div>
          </div>
          <div>
            <span className="text-gray-500">Last Updated:</span>
            <div className="font-medium">{new Date().toLocaleDateString()}</div>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex justify-between items-center pt-6 border-t border-gray-200">
        <button
          onClick={resetToDefaults}
          className="btn-secondary"
        >
          Reset to Defaults
        </button>

        <div className="flex space-x-3">
          <button
            onClick={loadSettings}
            className="btn-secondary"
          >
            Cancel Changes
          </button>
          <button
            onClick={saveSettings}
            disabled={isSaving}
            className="btn-primary"
          >
            {isSaving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </div>

      {/* Privacy Notice */}
      <div className="card bg-blue-50 border-blue-200">
        <div className="flex items-start">
          <ShieldCheckIcon className="h-6 w-6 text-blue-500 mr-3 mt-1 flex-shrink-0" />
          <div>
            <h4 className="font-medium text-blue-900 mb-2">Privacy & Security</h4>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>• All settings are stored locally in your browser</li>
              <li>• API keys are never transmitted to our servers</li>
              <li>• Log data is processed locally before AI analysis</li>
              <li>• Sensitive information is automatically redacted</li>
              <li>• No telemetry or tracking data is collected</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Settings