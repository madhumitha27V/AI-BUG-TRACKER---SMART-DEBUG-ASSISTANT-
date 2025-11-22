const OpenAI = require('openai');
const { getRow, runQuery, getRows } = require('../utils/database');
const crypto = require('crypto');

/**
 * AI Service for log analysis using OpenAI GPT-4
 */
class AIService {
  constructor() {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error('OPENAI_API_KEY environment variable is required');
    }
    
    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
    
    // Cache settings
    this.cacheExpiryHours = 24; // Cache expires after 24 hours
    this.maxCacheEntries = 1000; // Limit cache size
    
    // System prompt for log analysis
    this.systemPrompt = `You are an expert system administrator and developer specialized in log analysis. 
    Your task is to analyze error logs and provide structured insights.
    
    For each log, provide your analysis in the following JSON format:
    {
      "issueType": "string (e.g., 'Database Connection Error', 'Authentication Failure', 'Memory Leak')",
      "rootCause": "string (detailed explanation of what caused the issue)",
      "suggestedFix": "string (specific actionable steps to resolve the issue)",
      "severityRating": "string (one of: 'Critical', 'High', 'Medium', 'Low')",
      "confidence": "number (0-100, how confident you are in this analysis)",
      "affectedComponents": ["array of system components that might be affected"],
      "nextSteps": ["array of immediate actions to take"],
      "preventionTips": ["array of suggestions to prevent this issue in future"]
    }
    
    Guidelines:
    - Focus on actionable insights
    - Consider the context of modern web applications
    - Provide specific rather than generic advice
    - If multiple issues are present, focus on the most critical one
    - If the log is unclear or incomplete, indicate this in your confidence score
    - Be concise but comprehensive
    - Consider security implications when relevant`;
  }

  /**
   * Analyze log content using AI
   * @param {string} sanitizedContent - Sanitized log content
   * @param {string} filename - Original filename for context
   * @param {Object} metadata - Additional metadata
   * @returns {Promise<Object>} - Analysis result
   */
  async analyzeLog(sanitizedContent, filename = '', metadata = {}) {
    try {
      // Generate cache key for similar content
      const cacheKey = this.generateCacheKey(sanitizedContent);
      
      // Check cache first
      const cachedResult = await this.getCachedAnalysis(cacheKey);
      if (cachedResult) {
        console.log('Using cached analysis result');
        await this.updateCacheHitCount(cacheKey);
        return JSON.parse(cachedResult.ai_response);
      }

      // Prepare the user prompt
      const userPrompt = this.createAnalysisPrompt(sanitizedContent, filename, metadata);
      
      // Call OpenAI API
      console.log('Calling OpenAI API for log analysis...');
      const completion = await this.openai.chat.completions.create({
        model: 'gpt-4',
        messages: [
          { role: 'system', content: this.systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.2, // Lower temperature for more consistent analysis
        max_tokens: 2000,
        response_format: { type: 'json_object' }
      });

      const response = completion.choices[0].message.content;
      
      // Parse and validate response
      let analysis;
      try {
        analysis = JSON.parse(response);
        this.validateAnalysisStructure(analysis);
      } catch (parseError) {
        console.error('Failed to parse AI response:', parseError);
        throw new Error('Invalid AI response format');
      }

      // Cache the result
      await this.cacheAnalysis(cacheKey, response);
      
      // Add metadata to response
      analysis.metadata = {
        model: 'gpt-4',
        timestamp: new Date().toISOString(),
        cached: false,
        tokensUsed: completion.usage?.total_tokens || 0
      };

      return analysis;

    } catch (error) {
      console.error('Error in AI analysis:', error);
      
      // Return a fallback analysis if AI fails
      return this.createFallbackAnalysis(error.message);
    }
  }

  /**
   * Create analysis prompt for OpenAI
   * @private
   */
  createAnalysisPrompt(content, filename, metadata) {
    let prompt = `Please analyze the following error log:\n\n`;
    
    if (filename) {
      prompt += `Filename: ${filename}\n`;
    }
    
    if (metadata.fileSize) {
      prompt += `File size: ${metadata.fileSize} bytes\n`;
    }
    
    if (metadata.uploadTime) {
      prompt += `Upload time: ${metadata.uploadTime}\n`;
    }
    
    prompt += `\nLog content:\n${content}\n\n`;
    prompt += `Please provide a structured analysis following the JSON format specified in the system prompt.`;
    
    return prompt;
  }

  /**
   * Validate analysis structure
   * @private
   */
  validateAnalysisStructure(analysis) {
    const required = ['issueType', 'rootCause', 'suggestedFix', 'severityRating'];
    const missing = required.filter(field => !analysis[field]);
    
    if (missing.length > 0) {
      throw new Error(`Missing required fields: ${missing.join(', ')}`);
    }
    
    // Validate severity rating
    const validSeverities = ['Critical', 'High', 'Medium', 'Low'];
    if (!validSeverities.includes(analysis.severityRating)) {
      analysis.severityRating = 'Medium'; // Default fallback
    }
    
    // Ensure confidence is a number
    if (typeof analysis.confidence !== 'number') {
      analysis.confidence = 50; // Default fallback
    }
  }

  /**
   * Generate cache key for content similarity
   * @private
   */
  generateCacheKey(content) {
    // Normalize content for better cache hits
    const normalized = content
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .replace(/\d+/g, '#') // Replace numbers with # for better similarity
      .trim();
    
    return crypto.createHash('sha256').update(normalized).digest('hex');
  }

  /**
   * Get cached analysis if available
   * @private
   */
  async getCachedAnalysis(cacheKey) {
    try {
      const cacheExpiry = new Date();
      cacheExpiry.setHours(cacheExpiry.getHours() - this.cacheExpiryHours);
      
      const result = await getRow(
        'SELECT * FROM ai_cache WHERE content_hash = ? AND cache_time > ?',
        [cacheKey, cacheExpiry.toISOString()]
      );
      
      return result;
    } catch (error) {
      console.error('Error retrieving cached analysis:', error);
      return null;
    }
  }

  /**
   * Cache analysis result
   * @private
   */
  async cacheAnalysis(cacheKey, response) {
    try {
      // Clean old cache entries if we're approaching the limit
      await this.cleanOldCache();
      
      await runQuery(
        `INSERT OR REPLACE INTO ai_cache 
         (content_hash, ai_response, cache_time, hit_count) 
         VALUES (?, ?, ?, 1)`,
        [cacheKey, response, new Date().toISOString()]
      );
      
    } catch (error) {
      console.error('Error caching analysis:', error);
    }
  }

  /**
   * Update cache hit count
   * @private
   */
  async updateCacheHitCount(cacheKey) {
    try {
      await runQuery(
        'UPDATE ai_cache SET hit_count = hit_count + 1 WHERE content_hash = ?',
        [cacheKey]
      );
    } catch (error) {
      console.error('Error updating cache hit count:', error);
    }
  }

  /**
   * Clean old cache entries
   * @private
   */
  async cleanOldCache() {
    try {
      // Count current cache entries
      const countResult = await getRow('SELECT COUNT(*) as count FROM ai_cache');
      const currentCount = countResult?.count || 0;
      
      if (currentCount >= this.maxCacheEntries) {
        // Remove oldest entries (keep most frequently used)
        await runQuery(
          `DELETE FROM ai_cache 
           WHERE id NOT IN (
             SELECT id FROM ai_cache 
             ORDER BY hit_count DESC, cache_time DESC 
             LIMIT ?
           )`,
          [Math.floor(this.maxCacheEntries * 0.8)]
        );
      }
      
      // Also remove entries older than expiry time
      const cacheExpiry = new Date();
      cacheExpiry.setHours(cacheExpiry.getHours() - this.cacheExpiryHours);
      
      await runQuery(
        'DELETE FROM ai_cache WHERE cache_time < ?',
        [cacheExpiry.toISOString()]
      );
      
    } catch (error) {
      console.error('Error cleaning cache:', error);
    }
  }

  /**
   * Create fallback analysis when AI fails
   * @private
   */
  createFallbackAnalysis(errorMessage) {
    return {
      issueType: 'Analysis Failed',
      rootCause: `Unable to analyze log automatically. Error: ${errorMessage}`,
      suggestedFix: 'Please review the log manually or try uploading again. Ensure the log file contains valid error information.',
      severityRating: 'Medium',
      confidence: 0,
      affectedComponents: ['Unknown'],
      nextSteps: [
        'Review the log file manually',
        'Check for network connectivity issues',
        'Verify API key configuration',
        'Try analyzing a smaller portion of the log'
      ],
      preventionTips: [
        'Ensure log files are properly formatted',
        'Check that sensitive data has been redacted',
        'Verify file size is within limits'
      ],
      metadata: {
        model: 'fallback',
        timestamp: new Date().toISOString(),
        cached: false,
        error: errorMessage
      }
    };
  }

  /**
   * Get cache statistics
   */
  async getCacheStats() {
    try {
      const stats = await getRow(`
        SELECT 
          COUNT(*) as total_entries,
          SUM(hit_count) as total_hits,
          AVG(hit_count) as avg_hits_per_entry,
          MIN(cache_time) as oldest_entry,
          MAX(cache_time) as newest_entry
        FROM ai_cache
      `);
      
      return {
        totalEntries: stats?.total_entries || 0,
        totalHits: stats?.total_hits || 0,
        avgHitsPerEntry: parseFloat(stats?.avg_hits_per_entry || 0).toFixed(2),
        oldestEntry: stats?.oldest_entry,
        newestEntry: stats?.newest_entry,
        cacheHitRate: await this.calculateCacheHitRate()
      };
    } catch (error) {
      console.error('Error getting cache stats:', error);
      return null;
    }
  }

  /**
   * Calculate cache hit rate
   * @private
   */
  async calculateCacheHitRate() {
    try {
      // This is a simplified calculation
      // In a real implementation, you'd track API calls vs cache hits more precisely
      const cacheStats = await getRow('SELECT SUM(hit_count) as hits FROM ai_cache');
      const totalAnalyses = await getRow('SELECT COUNT(*) as total FROM analysis_results');
      
      const hits = cacheStats?.hits || 0;
      const total = totalAnalyses?.total || 1;
      
      return ((hits / (hits + total)) * 100).toFixed(2);
    } catch (error) {
      console.error('Error calculating cache hit rate:', error);
      return '0.00';
    }
  }

  /**
   * Clear cache (useful for maintenance)
   */
  async clearCache() {
    try {
      await runQuery('DELETE FROM ai_cache');
      return { success: true, message: 'Cache cleared successfully' };
    } catch (error) {
      console.error('Error clearing cache:', error);
      return { success: false, error: error.message };
    }
  }
}

module.exports = AIService;