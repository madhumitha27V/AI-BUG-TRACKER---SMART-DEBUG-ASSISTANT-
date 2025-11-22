const { initializeDatabase, closeDatabase } = require('./database');

/**
 * Initialize database script
 * Run this to set up the database tables
 */
async function initDB() {
  try {
    console.log('Initializing database...');
    
    await initializeDatabase();
    
    console.log('Database initialization completed successfully!');
    console.log('Database tables created:');
    console.log('- logs: Store uploaded log files and metadata');
    console.log('- analysis_results: Store AI analysis results');
    console.log('- ai_cache: Cache AI responses for similar logs');
    console.log('- duplicate_logs: Track duplicate log detection');
    
    closeDatabase();
    
  } catch (error) {
    console.error('Database initialization failed:', error);
    process.exit(1);
  }
}

// Run initialization if this file is executed directly
if (require.main === module) {
  initDB();
}

module.exports = { initDB };