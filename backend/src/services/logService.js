const fs = require('fs').promises;
const path = require('path');
const crypto = require('crypto');
const { runQuery, getRow, getRows } = require('../utils/database');
const RedactionService = require('./redactionService');
const AIService = require('./aiService');

/**
 * Log Service for handling log file operations
 */
class LogService {
  constructor() {
    this.redactionService = new RedactionService();
    this.aiService = new AIService();
    this.uploadDir = process.env.UPLOAD_DIR || './uploads';
    
    // Ensure upload directory exists
    this.ensureUploadDir();
  }

  /**
   * Ensure upload directory exists
   * @private
   */
  async ensureUploadDir() {
    try {
      await fs.mkdir(this.uploadDir, { recursive: true });
    } catch (error) {
      console.error('Error creating upload directory:', error);
    }
  }

  /**
   * Process uploaded log file
   * @param {Object} file - Multer file object
   * @param {Object} metadata - Additional metadata
   * @returns {Promise<Object>} - Processing result
   */
  async processLogFile(file, metadata = {}) {
    try {
      console.log(`Processing log file: ${file.originalname}`);
      
      // Read file content
      const originalContent = await fs.readFile(file.path, 'utf8');
      
      // Validate file content
      const validation = this.redactionService.validateContent(originalContent);
      
      // Redact sensitive information
      const { sanitized, redactionReport } = this.redactionService.redactSensitiveData(originalContent);
      
      // Generate content hash for duplicate detection
      const contentHash = this.redactionService.generateContentHash(sanitized);
      
      // Check for duplicates
      const duplicateCheck = await this.checkForDuplicates(contentHash);
      
      if (duplicateCheck.isDuplicate) {
        // Clean up uploaded file
        await this.cleanupFile(file.path);
        
        return {
          success: false,
          isDuplicate: true,
          message: 'This log file appears to be a duplicate',
          duplicateInfo: duplicateCheck,
          suggestions: await this.getDuplicateSuggestions(duplicateCheck.originalLog)
        };
      }
      
      // Move file to permanent location
      const permanentPath = await this.moveToPermamentLocation(file);
      
      // Store log in database
      const logId = await this.storeLog({
        filename: file.originalname,
        originalContent,
        sanitizedContent: sanitized,
        contentHash,
        fileSize: file.size,
        filePath: permanentPath,
        metadata: JSON.stringify({
          ...metadata,
          redactionReport,
          validation,
          mimeType: file.mimetype,
          originalPath: file.path
        })
      });
      
      // Analyze with AI
      let analysisResult = null;
      try {
        analysisResult = await this.aiService.analyzeLog(
          sanitized, 
          file.originalname, 
          {
            fileSize: file.size,
            uploadTime: new Date().toISOString(),
            ...metadata
          }
        );
        
        // Store analysis result
        await this.storeAnalysis(logId, analysisResult);
        
      } catch (aiError) {
        console.error('AI analysis failed:', aiError);
        // Continue without AI analysis - user can retry later
      }
      
      return {
        success: true,
        logId,
        filename: file.originalname,
        fileSize: file.size,
        redactionReport,
        validation,
        analysis: analysisResult,
        message: 'Log file processed successfully'
      };
      
    } catch (error) {
      console.error('Error processing log file:', error);
      
      // Clean up on error
      if (file.path) {
        await this.cleanupFile(file.path);
      }
      
      throw new Error(`Failed to process log file: ${error.message}`);
    }
  }

  /**
   * Check for duplicate logs
   * @private
   */
  async checkForDuplicates(contentHash) {
    try {
      const existingLog = await getRow(
        'SELECT id, filename, upload_time, file_size FROM logs WHERE content_hash = ?',
        [contentHash]
      );
      
      if (existingLog) {
        return {
          isDuplicate: true,
          originalLog: existingLog,
          similarity: 100 // Exact match
        };
      }
      
      // Check for similar logs (simplified - in production you might want fuzzy matching)
      const similarLogs = await this.findSimilarLogs(contentHash);
      
      if (similarLogs.length > 0) {
        return {
          isDuplicate: false,
          hasSimilar: true,
          similarLogs: similarLogs.slice(0, 3) // Return top 3 similar logs
        };
      }
      
      return { isDuplicate: false };
      
    } catch (error) {
      console.error('Error checking for duplicates:', error);
      return { isDuplicate: false, error: error.message };
    }
  }

  /**
   * Find similar logs (simplified implementation)
   * @private
   */
  async findSimilarLogs(contentHash) {
    try {
      // This is a simplified similarity check
      // In production, you might want to use more sophisticated algorithms
      const recentLogs = await getRows(`
        SELECT id, filename, upload_time, content_hash, file_size
        FROM logs 
        WHERE upload_time > datetime('now', '-7 days')
        ORDER BY upload_time DESC 
        LIMIT 50
      `);
      
      const similar = [];
      for (const log of recentLogs) {
        const similarity = this.calculateHashSimilarity(contentHash, log.content_hash);
        if (similarity > 70) { // 70% similarity threshold
          similar.push({
            ...log,
            similarity
          });
        }
      }
      
      return similar.sort((a, b) => b.similarity - a.similarity);
      
    } catch (error) {
      console.error('Error finding similar logs:', error);
      return [];
    }
  }

  /**
   * Calculate hash similarity (simplified)
   * @private
   */
  calculateHashSimilarity(hash1, hash2) {
    if (hash1 === hash2) return 100;
    
    // Simple character-level similarity
    let matches = 0;
    const minLength = Math.min(hash1.length, hash2.length);
    
    for (let i = 0; i < minLength; i++) {
      if (hash1[i] === hash2[i]) matches++;
    }
    
    return (matches / Math.max(hash1.length, hash2.length)) * 100;
  }

  /**
   * Get suggestions for duplicate logs
   * @private
   */
  async getDuplicateSuggestions(originalLog) {
    try {
      // Get existing analysis for the duplicate log
      const analysis = await getRow(
        'SELECT * FROM analysis_results WHERE log_id = ? ORDER BY analysis_time DESC LIMIT 1',
        [originalLog.id]
      );
      
      return {
        message: 'This log has already been analyzed',
        originalUploadTime: originalLog.upload_time,
        hasAnalysis: !!analysis,
        suggestions: [
          'View the existing analysis results',
          'Compare with the original upload',
          'Check if this is an updated version of the same issue'
        ]
      };
      
    } catch (error) {
      console.error('Error getting duplicate suggestions:', error);
      return {
        message: 'Duplicate detected but unable to retrieve suggestions',
        suggestions: ['Please check your upload history']
      };
    }
  }

  /**
   * Move file to permanent location
   * @private
   */
  async moveToPermamentLocation(file) {
    try {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const sanitizedFilename = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
      const permanentFilename = `${timestamp}_${sanitizedFilename}`;
      const permanentPath = path.join(this.uploadDir, permanentFilename);
      
      await fs.rename(file.path, permanentPath);
      
      return permanentPath;
      
    } catch (error) {
      console.error('Error moving file to permanent location:', error);
      throw error;
    }
  }

  /**
   * Store log in database
   * @private
   */
  async storeLog(logData) {
    try {
      const result = await runQuery(`
        INSERT INTO logs 
        (filename, original_content, sanitized_content, content_hash, file_size, file_path, metadata)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, [
        logData.filename,
        logData.originalContent,
        logData.sanitizedContent,
        logData.contentHash,
        logData.fileSize,
        logData.filePath,
        logData.metadata
      ]);
      
      return result.id;
      
    } catch (error) {
      console.error('Error storing log in database:', error);
      throw error;
    }
  }

  /**
   * Store analysis result
   * @private
   */
  async storeAnalysis(logId, analysis) {
    try {
      await runQuery(`
        INSERT INTO analysis_results 
        (log_id, issue_type, root_cause, suggested_fix, severity_rating, ai_response)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [
        logId,
        analysis.issueType,
        analysis.rootCause,
        analysis.suggestedFix,
        analysis.severityRating,
        JSON.stringify(analysis)
      ]);
      
    } catch (error) {
      console.error('Error storing analysis result:', error);
      throw error;
    }
  }

  /**
   * Get log by ID
   */
  async getLogById(logId) {
    try {
      const log = await getRow(`
        SELECT l.*, a.* 
        FROM logs l
        LEFT JOIN analysis_results a ON l.id = a.log_id
        WHERE l.id = ?
      `, [logId]);
      
      if (log) {
        log.metadata = JSON.parse(log.metadata || '{}');
        if (log.ai_response) {
          log.analysis = JSON.parse(log.ai_response);
        }
      }
      
      return log;
      
    } catch (error) {
      console.error('Error retrieving log:', error);
      return null;
    }
  }

  /**
   * Get all logs with pagination
   */
  async getAllLogs(page = 1, limit = 20) {
    try {
      const offset = (page - 1) * limit;
      
      const logs = await getRows(`
        SELECT 
          l.id, l.filename, l.file_size, l.upload_time,
          a.issue_type, a.severity_rating, a.analysis_time
        FROM logs l
        LEFT JOIN analysis_results a ON l.id = a.log_id
        ORDER BY l.upload_time DESC
        LIMIT ? OFFSET ?
      `, [limit, offset]);
      
      const totalCount = await getRow('SELECT COUNT(*) as count FROM logs');
      
      return {
        logs,
        pagination: {
          page,
          limit,
          total: totalCount.count,
          pages: Math.ceil(totalCount.count / limit)
        }
      };
      
    } catch (error) {
      console.error('Error retrieving logs:', error);
      return { logs: [], pagination: { page: 1, limit, total: 0, pages: 0 } };
    }
  }

  /**
   * Delete log and associated files
   */
  async deleteLog(logId) {
    try {
      // Get log info first
      const log = await getRow('SELECT file_path FROM logs WHERE id = ?', [logId]);
      
      if (!log) {
        throw new Error('Log not found');
      }
      
      // Delete from database (cascades to analysis_results)
      await runQuery('DELETE FROM logs WHERE id = ?', [logId]);
      
      // Delete physical file
      if (log.file_path) {
        await this.cleanupFile(log.file_path);
      }
      
      return { success: true, message: 'Log deleted successfully' };
      
    } catch (error) {
      console.error('Error deleting log:', error);
      throw error;
    }
  }

  /**
   * Reanalyze log with AI
   */
  async reanalyzeLog(logId) {
    try {
      const log = await getRow('SELECT * FROM logs WHERE id = ?', [logId]);
      
      if (!log) {
        throw new Error('Log not found');
      }
      
      // Parse metadata
      const metadata = JSON.parse(log.metadata || '{}');
      
      // Reanalyze with AI
      const analysis = await this.aiService.analyzeLog(
        log.sanitized_content,
        log.filename,
        {
          fileSize: log.file_size,
          uploadTime: log.upload_time,
          reanalysis: true,
          ...metadata
        }
      );
      
      // Update existing analysis or create new one
      await runQuery(`
        INSERT OR REPLACE INTO analysis_results 
        (log_id, issue_type, root_cause, suggested_fix, severity_rating, ai_response)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [
        logId,
        analysis.issueType,
        analysis.rootCause,
        analysis.suggestedFix,
        analysis.severityRating,
        JSON.stringify(analysis)
      ]);
      
      return analysis;
      
    } catch (error) {
      console.error('Error reanalyzing log:', error);
      throw error;
    }
  }

  /**
   * Get dashboard statistics
   */
  async getDashboardStats() {
    try {
      const [
        totalLogs,
        analyzedLogs,
        criticalIssues,
        recentUploads,
        severityBreakdown,
        cacheStats
      ] = await Promise.all([
        getRow('SELECT COUNT(*) as count FROM logs'),
        getRow('SELECT COUNT(*) as count FROM analysis_results'),
        getRow("SELECT COUNT(*) as count FROM analysis_results WHERE severity_rating = 'Critical'"),
        getRows(`
          SELECT filename, upload_time, file_size 
          FROM logs 
          ORDER BY upload_time DESC 
          LIMIT 5
        `),
        getRows(`
          SELECT severity_rating, COUNT(*) as count 
          FROM analysis_results 
          GROUP BY severity_rating
        `),
        this.aiService.getCacheStats()
      ]);
      
      return {
        totalLogs: totalLogs.count,
        analyzedLogs: analyzedLogs.count,
        criticalIssues: criticalIssues.count,
        recentUploads,
        severityBreakdown: severityBreakdown.reduce((acc, item) => {
          acc[item.severity_rating] = item.count;
          return acc;
        }, {}),
        cacheStats
      };
      
    } catch (error) {
      console.error('Error getting dashboard stats:', error);
      return null;
    }
  }

  /**
   * Search logs (simplified implementation)
   */
  async searchLogs(query, options = {}) {
    try {
      const { type, severity, page = 1, limit = 20 } = options;
      const offset = (page - 1) * limit;
      
      let sql = `
        SELECT 
          l.id, l.filename, l.file_size, l.upload_time,
          a.issue_type, a.severity_rating, a.analysis_time
        FROM logs l
        LEFT JOIN analysis_results a ON l.id = a.log_id
        WHERE (l.filename LIKE ? OR l.sanitized_content LIKE ?)
      `;
      
      const params = [`%${query}%`, `%${query}%`];
      
      if (type) {
        sql += ' AND a.issue_type LIKE ?';
        params.push(`%${type}%`);
      }
      
      if (severity) {
        sql += ' AND a.severity_rating = ?';
        params.push(severity);
      }
      
      sql += ' ORDER BY l.upload_time DESC LIMIT ? OFFSET ?';
      params.push(limit, offset);
      
      const logs = await getRows(sql, params);
      
      // Get total count for pagination
      let countSql = `
        SELECT COUNT(*) as count
        FROM logs l
        LEFT JOIN analysis_results a ON l.id = a.log_id
        WHERE (l.filename LIKE ? OR l.sanitized_content LIKE ?)
      `;
      
      const countParams = [`%${query}%`, `%${query}%`];
      
      if (type) {
        countSql += ' AND a.issue_type LIKE ?';
        countParams.push(`%${type}%`);
      }
      
      if (severity) {
        countSql += ' AND a.severity_rating = ?';
        countParams.push(severity);
      }
      
      const totalCount = await getRow(countSql, countParams);
      
      return {
        logs,
        pagination: {
          page,
          limit,
          total: totalCount.count,
          pages: Math.ceil(totalCount.count / limit)
        }
      };
      
    } catch (error) {
      console.error('Error searching logs:', error);
      return { logs: [], pagination: { page: 1, limit, total: 0, pages: 0 } };
    }
  }

  /**
   * Export logs in different formats
   */
  async exportLogs(format, filters = {}) {
    try {
      const { severity, dateFrom, dateTo } = filters;
      
      let sql = `
        SELECT 
          l.filename, l.file_size, l.upload_time,
          a.issue_type, a.root_cause, a.suggested_fix, a.severity_rating
        FROM logs l
        LEFT JOIN analysis_results a ON l.id = a.log_id
        WHERE 1=1
      `;
      
      const params = [];
      
      if (severity) {
        sql += ' AND a.severity_rating = ?';
        params.push(severity);
      }
      
      if (dateFrom) {
        sql += ' AND l.upload_time >= ?';
        params.push(dateFrom);
      }
      
      if (dateTo) {
        sql += ' AND l.upload_time <= ?';
        params.push(dateTo);
      }
      
      sql += ' ORDER BY l.upload_time DESC';
      
      const logs = await getRows(sql, params);
      
      if (format === 'csv') {
        return this.generateCSV(logs);
      } else if (format === 'json') {
        return JSON.stringify(logs, null, 2);
      }
      
      throw new Error('Unsupported export format');
      
    } catch (error) {
      console.error('Error exporting logs:', error);
      throw error;
    }
  }

  /**
   * Generate CSV from logs data
   * @private
   */
  generateCSV(logs) {
    if (logs.length === 0) {
      return 'filename,file_size,upload_time,issue_type,severity_rating,root_cause,suggested_fix\n';
    }
    
    const headers = [
      'filename',
      'file_size',
      'upload_time',
      'issue_type',
      'severity_rating',
      'root_cause',
      'suggested_fix'
    ];
    
    const csvRows = [headers.join(',')];
    
    for (const log of logs) {
      const row = [
        `"${(log.filename || '').replace(/"/g, '""')}"`,
        log.file_size || 0,
        `"${log.upload_time || ''}"`,
        `"${(log.issue_type || '').replace(/"/g, '""')}"`,
        `"${(log.severity_rating || '').replace(/"/g, '""')}"`,
        `"${(log.root_cause || '').replace(/"/g, '""')}"`,
        `"${(log.suggested_fix || '').replace(/"/g, '""')}"`
      ];
      csvRows.push(row.join(','));
    }
    
    return csvRows.join('\n');
  }

  /**
   * Clean up file
   * @private
   */
  async cleanupFile(filePath) {
    try {
      await fs.unlink(filePath);
    } catch (error) {
      console.warn('Warning: Could not delete file:', filePath, error.message);
    }
  }
}

module.exports = LogService;