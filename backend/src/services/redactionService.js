const crypto = require('crypto');

/**
 * Sensitive Data Redaction Service
 * Detects and redacts sensitive information from log files
 */
class RedactionService {
  constructor() {
    // Regex patterns for different types of sensitive data
    this.patterns = {
      // File paths (Windows and Unix)
      filePaths: [
        /[A-Za-z]:\\[\w\s\-\\\.]+/g, // Windows paths
        /\/[\w\s\-\/\.]+/g, // Unix paths
        /~\/[\w\s\-\/\.]+/g, // Home directory paths
        /\.\/[\w\s\-\/\.]+/g, // Relative paths
        /\.\.\/[\w\s\-\/\.]+/g, // Parent directory paths
      ],
      
      // IP addresses (IPv4 and IPv6)
      ipAddresses: [
        /\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b/g, // IPv4
        /\b(?:[A-F0-9]{1,4}:){7}[A-F0-9]{1,4}\b/gi, // IPv6 full
        /\b(?:[A-F0-9]{1,4}:){1,7}:(?:[A-F0-9]{1,4}:){0,6}[A-F0-9]{1,4}\b/gi, // IPv6 compressed
      ],
      
      // Usernames and email addresses
      usernames: [
        /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g, // Email addresses
        /user[name]*[:\s=]+[\w\.\-]+/gi,
        /username[:\s=]+[\w\.\-]+/gi,
        /login[:\s=]+[\w\.\-]+/gi,
        /account[:\s=]+[\w\.\-]+/gi,
      ],
      
      // API keys and tokens
      apiKeys: [
        /['"](sk|pk)_[a-zA-Z0-9_]{20,}['"]/g, // OpenAI style keys
        /['"](xoxb|xoxa|xoxp)-[0-9]{12}-[0-9]{12}-[a-zA-Z0-9]{24}['"]/g, // Slack tokens
        /['"](AKIA)[A-Z0-9]{16}['"]/g, // AWS access keys
        /['"](ya29\.)[A-Za-z0-9_\-]{68}['"]/g, // Google OAuth tokens
        /['"](ghp_)[a-zA-Z0-9]{36}['"]/g, // GitHub personal access tokens
        /api[_\s]*key[:\s=]+['"]*[A-Za-z0-9_\-]+['"]*$/gmi,
        /secret[_\s]*key[:\s=]+['"]*[A-Za-z0-9_\-]+['"]*$/gmi,
        /token[:\s=]+['"]*[A-Za-z0-9_\-\.]+['"]*$/gmi,
        /bearer\s+[A-Za-z0-9_\-\.]+/gi,
        /authorization[:\s=]+['"]*[A-Za-z0-9_\-\.]+['"]*$/gmi,
      ],
      
      // URLs and domains
      urls: [
        /https?:\/\/(www\.)?[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_\+.~#?&//=]*)/g,
        /ftp:\/\/[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_\+.~#?&//=]*)/g,
        /www\.[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_\+.~#?&//=]*)/g,
      ],
      
      // Timestamps (various formats)
      timestamps: [
        /\b\d{4}-\d{2}-\d{2}[\sT]\d{2}:\d{2}:\d{2}(\.\d{3,6})?([+-]\d{2}:?\d{2}|Z)?\b/g, // ISO format
        /\b\d{2}\/\d{2}\/\d{4}\s\d{2}:\d{2}:\d{2}\b/g, // MM/DD/YYYY HH:MM:SS
        /\b\d{2}-\d{2}-\d{4}\s\d{2}:\d{2}:\d{2}\b/g, // DD-MM-YYYY HH:MM:SS
        /\b\d{1,2}\/\d{1,2}\/\d{4}\s\d{1,2}:\d{2}:\d{2}\s?(AM|PM)?\b/gi, // M/D/YYYY H:MM:SS AM/PM
      ],
      
      // Database connection strings
      dbConnections: [
        /mongodb:\/\/[^\s]+/g,
        /mysql:\/\/[^\s]+/g,
        /postgresql:\/\/[^\s]+/g,
        /redis:\/\/[^\s]+/g,
        /Server=[\w\.-]+;Database=[\w\.-]+;/gi,
        /Data Source=[\w\.-]+;Initial Catalog=[\w\.-]+;/gi,
      ],
      
      // Social Security Numbers, Credit Cards, etc.
      sensitive: [
        /\b\d{3}-\d{2}-\d{4}\b/g, // SSN format
        /\b\d{4}\s?\d{4}\s?\d{4}\s?\d{4}\b/g, // Credit card format
        /\b\d{9}\b/g, // 9-digit numbers that might be sensitive
      ],
      
      // Session IDs and similar
      sessionIds: [
        /session[_\s]*id[:\s=]+[A-Za-z0-9_\-]+/gi,
        /jsessionid[:\s=]+[A-Za-z0-9_\-]+/gi,
        /phpsessid[:\s=]+[A-Za-z0-9_\-]+/gi,
        /_session[:\s=]+[A-Za-z0-9_\-]+/gi,
      ]
    };
    
    // Replacement patterns
    this.replacements = {
      filePaths: '[REDACTED_PATH]',
      ipAddresses: '[REDACTED_IP]',
      usernames: '[REDACTED_USER]',
      apiKeys: '[REDACTED_API_KEY]',
      urls: '[REDACTED_URL]',
      timestamps: '[REDACTED_TIMESTAMP]',
      dbConnections: '[REDACTED_DB_CONNECTION]',
      sensitive: '[REDACTED_SENSITIVE]',
      sessionIds: '[REDACTED_SESSION_ID]'
    };
  }

  /**
   * Redact sensitive information from log content
   * @param {string} content - Original log content
   * @param {Object} options - Redaction options
   * @returns {Object} - { sanitized: string, redactionReport: Object }
   */
  redactSensitiveData(content, options = {}) {
    if (!content || typeof content !== 'string') {
      return { 
        sanitized: content, 
        redactionReport: { totalRedactions: 0, categories: {} } 
      };
    }

    let sanitized = content;
    const redactionReport = {
      totalRedactions: 0,
      categories: {}
    };

    // Apply redaction for each category
    Object.keys(this.patterns).forEach(category => {
      if (options.skipCategories && options.skipCategories.includes(category)) {
        return;
      }

      const categoryPatterns = this.patterns[category];
      const replacement = this.replacements[category];
      let categoryRedactions = 0;

      categoryPatterns.forEach(pattern => {
        const matches = sanitized.match(pattern) || [];
        categoryRedactions += matches.length;
        sanitized = sanitized.replace(pattern, replacement);
      });

      if (categoryRedactions > 0) {
        redactionReport.categories[category] = categoryRedactions;
        redactionReport.totalRedactions += categoryRedactions;
      }
    });

    // Additional custom redaction based on options
    if (options.customPatterns) {
      options.customPatterns.forEach(({ pattern, replacement }) => {
        try {
          const regex = new RegExp(pattern, 'gi');
          const matches = sanitized.match(regex) || [];
          if (matches.length > 0) {
            sanitized = sanitized.replace(regex, replacement);
            redactionReport.totalRedactions += matches.length;
            redactionReport.categories.custom = 
              (redactionReport.categories.custom || 0) + matches.length;
          }
        } catch (error) {
          console.warn('Invalid custom pattern:', pattern, error.message);
        }
      });
    }

    return {
      sanitized,
      redactionReport
    };
  }

  /**
   * Generate a hash for the sanitized content to detect duplicates
   * @param {string} content - Sanitized content
   * @returns {string} - SHA-256 hash
   */
  generateContentHash(content) {
    return crypto.createHash('sha256').update(content || '').digest('hex');
  }

  /**
   * Validate if content appears to contain sensitive data
   * @param {string} content - Content to validate
   * @returns {Object} - Validation result with warnings
   */
  validateContent(content) {
    const result = {
      isValid: true,
      warnings: [],
      riskLevel: 'low'
    };

    if (!content) {
      result.warnings.push('Empty content provided');
      return result;
    }

    // Check for potential sensitive patterns
    let riskScore = 0;
    const risks = [];

    Object.keys(this.patterns).forEach(category => {
      const categoryPatterns = this.patterns[category];
      let categoryMatches = 0;
      
      categoryPatterns.forEach(pattern => {
        const matches = content.match(pattern) || [];
        categoryMatches += matches.length;
      });

      if (categoryMatches > 0) {
        risks.push(`${categoryMatches} potential ${category} found`);
        riskScore += categoryMatches * this.getCategoryRiskWeight(category);
      }
    });

    // Determine risk level
    if (riskScore > 20) {
      result.riskLevel = 'high';
    } else if (riskScore > 5) {
      result.riskLevel = 'medium';
    }

    if (risks.length > 0) {
      result.warnings = risks;
      result.isValid = false;
    }

    return result;
  }

  /**
   * Get risk weight for different categories
   * @private
   */
  getCategoryRiskWeight(category) {
    const weights = {
      apiKeys: 5,
      dbConnections: 4,
      sensitive: 3,
      sessionIds: 2,
      usernames: 2,
      ipAddresses: 1,
      urls: 1,
      filePaths: 1,
      timestamps: 0.5
    };
    return weights[category] || 1;
  }

  /**
   * Check if content should be processed by AI
   * @param {string} content - Content to check
   * @returns {boolean} - Whether content is safe for AI processing
   */
  isSafeForAI(content) {
    const validation = this.validateContent(content);
    return validation.riskLevel === 'low';
  }

  /**
   * Get redaction statistics
   * @param {Object} redactionReport - Report from redactSensitiveData
   * @returns {Object} - Formatted statistics
   */
  getRedactionStats(redactionReport) {
    return {
      totalRedactions: redactionReport.totalRedactions,
      categoriesAffected: Object.keys(redactionReport.categories).length,
      breakdown: redactionReport.categories,
      riskReduction: this.calculateRiskReduction(redactionReport)
    };
  }

  /**
   * Calculate risk reduction percentage
   * @private
   */
  calculateRiskReduction(redactionReport) {
    const totalWeightedRedactions = Object.entries(redactionReport.categories)
      .reduce((sum, [category, count]) => {
        return sum + (count * this.getCategoryRiskWeight(category));
      }, 0);
    
    // Rough calculation - more redactions = higher risk reduction
    return Math.min(95, Math.round(totalWeightedRedactions * 10));
  }
}

module.exports = RedactionService;