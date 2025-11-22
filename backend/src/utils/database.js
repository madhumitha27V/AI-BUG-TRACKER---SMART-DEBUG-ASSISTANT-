const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const DB_PATH = process.env.DATABASE_PATH || path.join(__dirname, '../../database/logs.db');

// Ensure database directory exists
const dbDir = path.dirname(DB_PATH);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

let db = null;

/**
 * Initialize database connection
 */
function initializeDatabase() {
  return new Promise((resolve, reject) => {
    db = new sqlite3.Database(DB_PATH, (err) => {
      if (err) {
        console.error('Error opening database:', err);
        reject(err);
        return;
      }
      
      console.log('Connected to SQLite database');
      createTables()
        .then(resolve)
        .catch(reject);
    });
  });
}

/**
 * Create database tables
 */
function createTables() {
  return new Promise((resolve, reject) => {
    const queries = [
      // Logs table for storing uploaded log files
      `CREATE TABLE IF NOT EXISTS logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        filename TEXT NOT NULL,
        original_content TEXT NOT NULL,
        sanitized_content TEXT NOT NULL,
        content_hash TEXT UNIQUE NOT NULL,
        file_size INTEGER NOT NULL,
        upload_time DATETIME DEFAULT CURRENT_TIMESTAMP,
        file_path TEXT,
        metadata TEXT
      )`,
      
      // Analysis results table
      `CREATE TABLE IF NOT EXISTS analysis_results (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        log_id INTEGER NOT NULL,
        issue_type TEXT,
        root_cause TEXT,
        suggested_fix TEXT,
        severity_rating TEXT,
        ai_response TEXT,
        analysis_time DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (log_id) REFERENCES logs (id) ON DELETE CASCADE
      )`,
      
      // Cache table for AI responses
      `CREATE TABLE IF NOT EXISTS ai_cache (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        content_hash TEXT UNIQUE NOT NULL,
        ai_response TEXT NOT NULL,
        cache_time DATETIME DEFAULT CURRENT_TIMESTAMP,
        hit_count INTEGER DEFAULT 1
      )`,
      
      // Duplicate detection table
      `CREATE TABLE IF NOT EXISTS duplicate_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        original_log_id INTEGER NOT NULL,
        duplicate_log_id INTEGER NOT NULL,
        similarity_score REAL NOT NULL,
        detection_time DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (original_log_id) REFERENCES logs (id) ON DELETE CASCADE,
        FOREIGN KEY (duplicate_log_id) REFERENCES logs (id) ON DELETE CASCADE
      )`
    ];
    
    // Create indexes for better performance
    const indexes = [
      'CREATE INDEX IF NOT EXISTS idx_logs_content_hash ON logs (content_hash)',
      'CREATE INDEX IF NOT EXISTS idx_logs_upload_time ON logs (upload_time)',
      'CREATE INDEX IF NOT EXISTS idx_analysis_log_id ON analysis_results (log_id)',
      'CREATE INDEX IF NOT EXISTS idx_cache_hash ON ai_cache (content_hash)',
      'CREATE INDEX IF NOT EXISTS idx_cache_time ON ai_cache (cache_time)'
    ];
    
    let completed = 0;
    const totalTables = queries.length;
    
    // Execute table creation queries first
    queries.forEach((query) => {
      db.run(query, (err) => {
        if (err) {
          console.error('Error creating table:', err);
          reject(err);
          return;
        }
        completed++;
        if (completed === totalTables) {
          // All tables created, now create indexes
          createIndexes(indexes, resolve, reject);
        }
      });
    });
  });
}

/**
 * Create database indexes after tables are created
 */
function createIndexes(indexes, resolve, reject) {
  let completed = 0;
  const totalIndexes = indexes.length;
  
  indexes.forEach((query) => {
    db.run(query, (err) => {
      if (err) {
        console.error('Error creating index:', err);
        reject(err);
        return;
      }
      completed++;
      if (completed === totalIndexes) {
        console.log('All database tables and indexes created successfully');
        resolve();
      }
    });
  });
}

/**
 * Get database connection
 */
function getDatabase() {
  if (!db) {
    throw new Error('Database not initialized. Call initializeDatabase() first.');
  }
  return db;
}

/**
 * Execute a query with parameters
 */
function runQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    const database = getDatabase();
    database.run(sql, params, function(err) {
      if (err) {
        reject(err);
        return;
      }
      resolve({ id: this.lastID, changes: this.changes });
    });
  });
}

/**
 * Get a single row from database
 */
function getRow(sql, params = []) {
  return new Promise((resolve, reject) => {
    const database = getDatabase();
    database.get(sql, params, (err, row) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(row);
    });
  });
}

/**
 * Get multiple rows from database
 */
function getRows(sql, params = []) {
  return new Promise((resolve, reject) => {
    const database = getDatabase();
    database.all(sql, params, (err, rows) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(rows);
    });
  });
}

/**
 * Close database connection
 */
function closeDatabase() {
  if (db) {
    db.close((err) => {
      if (err) {
        console.error('Error closing database:', err);
      } else {
        console.log('Database connection closed');
      }
    });
  }
}

module.exports = {
  initializeDatabase,
  getDatabase,
  runQuery,
  getRow,
  getRows,
  closeDatabase
};