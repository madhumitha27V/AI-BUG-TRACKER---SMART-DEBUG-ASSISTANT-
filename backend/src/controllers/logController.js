const express = require('express');
const multer = require('multer');
const path = require('path');
const Joi = require('joi');
const LogService = require('../services/logService');

const router = express.Router();
const logService = new LogService();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, process.env.UPLOAD_DIR || './uploads');
  },
  filename: function (req, file, cb) {
    // Generate unique filename to avoid conflicts
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

// File filter for allowed file types
const fileFilter = (req, file, cb) => {
  const allowedTypes = ['.log', '.txt', '.json'];
  const ext = path.extname(file.originalname).toLowerCase();
  
  if (allowedTypes.includes(ext) || file.mimetype.startsWith('text/')) {
    cb(null, true);
  } else {
    cb(new Error(`File type not allowed. Allowed types: ${allowedTypes.join(', ')}`), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 5 * 1024 * 1024, // 5MB default
    files: 1
  }
});

// Validation schemas
const uploadSchema = Joi.object({
  description: Joi.string().max(500).optional(),
  tags: Joi.string().max(200).optional(),
  environment: Joi.string().valid('development', 'staging', 'production', 'testing').optional()
});

/**
 * POST /api/logs/upload
 * Upload and analyze a log file
 */
router.post('/upload', upload.single('logFile'), async (req, res) => {
  try {
    // Validate request
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No file uploaded. Please select a log file.'
      });
    }
    
    // Validate additional data
    const { error, value } = uploadSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: error.details[0].message
      });
    }
    
    // Process the log file
    const result = await logService.processLogFile(req.file, value);
    
    if (!result.success) {
      return res.status(200).json(result); // Not an error, just duplicate detection
    }
    
    res.json(result);
    
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to upload and analyze log file'
    });
  }
});

/**
 * GET /api/logs
 * Get all logs with pagination
 */
router.get('/', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = Math.min(parseInt(req.query.limit) || 20, 100); // Max 100 per page
    
    const result = await logService.getAllLogs(page, limit);
    
    res.json({
      success: true,
      data: result
    });
    
  } catch (error) {
    console.error('Get logs error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve logs'
    });
  }
});

/**
 * GET /api/logs/:id
 * Get a specific log with analysis
 */
router.get('/:id', async (req, res) => {
  try {
    const logId = parseInt(req.params.id);
    
    if (isNaN(logId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid log ID'
      });
    }
    
    const log = await logService.getLogById(logId);
    
    if (!log) {
      return res.status(404).json({
        success: false,
        error: 'Log not found'
      });
    }
    
    res.json({
      success: true,
      data: log
    });
    
  } catch (error) {
    console.error('Get log error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve log'
    });
  }
});

/**
 * POST /api/logs/:id/reanalyze
 * Reanalyze a log with AI
 */
router.post('/:id/reanalyze', async (req, res) => {
  try {
    const logId = parseInt(req.params.id);
    
    if (isNaN(logId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid log ID'
      });
    }
    
    const analysis = await logService.reanalyzeLog(logId);
    
    res.json({
      success: true,
      data: analysis,
      message: 'Log reanalyzed successfully'
    });
    
  } catch (error) {
    console.error('Reanalyze error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to reanalyze log'
    });
  }
});

/**
 * DELETE /api/logs/:id
 * Delete a log file
 */
router.delete('/:id', async (req, res) => {
  try {
    const logId = parseInt(req.params.id);
    
    if (isNaN(logId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid log ID'
      });
    }
    
    const result = await logService.deleteLog(logId);
    
    res.json(result);
    
  } catch (error) {
    console.error('Delete log error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to delete log'
    });
  }
});

/**
 * GET /api/logs/dashboard/stats
 * Get dashboard statistics
 */
router.get('/dashboard/stats', async (req, res) => {
  try {
    const stats = await logService.getDashboardStats();
    
    res.json({
      success: true,
      data: stats
    });
    
  } catch (error) {
    console.error('Dashboard stats error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve dashboard statistics'
    });
  }
});

/**
 * GET /api/logs/search
 * Search logs by filename or content
 */
router.get('/search', async (req, res) => {
  try {
    const { q: query, type, severity, page = 1, limit = 20 } = req.query;
    
    if (!query) {
      return res.status(400).json({
        success: false,
        error: 'Search query is required'
      });
    }
    
    // This is a simplified search implementation
    // In production, you might want to use full-text search
    const searchResults = await logService.searchLogs(query, {
      type,
      severity,
      page: parseInt(page),
      limit: Math.min(parseInt(limit), 100)
    });
    
    res.json({
      success: true,
      data: searchResults
    });
    
  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to search logs'
    });
  }
});

/**
 * GET /api/logs/export/:format
 * Export logs in different formats
 */
router.get('/export/:format', async (req, res) => {
  try {
    const { format } = req.params;
    const allowedFormats = ['json', 'csv'];
    
    if (!allowedFormats.includes(format)) {
      return res.status(400).json({
        success: false,
        error: `Unsupported export format. Allowed: ${allowedFormats.join(', ')}`
      });
    }
    
    const exportData = await logService.exportLogs(format, req.query);
    
    // Set appropriate headers for file download
    const timestamp = new Date().toISOString().split('T')[0];
    const filename = `logs-export-${timestamp}.${format}`;
    
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', format === 'json' ? 'application/json' : 'text/csv');
    
    res.send(exportData);
    
  } catch (error) {
    console.error('Export error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to export logs'
    });
  }
});

// Error handling middleware specific to this router
router.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        error: 'File too large. Maximum size is 5MB.'
      });
    }
    if (error.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({
        success: false,
        error: 'Unexpected file. Please use the correct field name "logFile".'
      });
    }
  }
  
  next(error);
});

module.exports = router;