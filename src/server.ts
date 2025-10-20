import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import emailRoutes from './routes/emailRoutes';
import { initializeElasticsearch } from './services/esService';
import { initializeChromaDB } from './services/aiService';
import { EmailSyncService } from './services/emailSync';

// Load environment variables
dotenv.config();

// Debug environment variables
console.log('🔍 Environment variables debug:');
console.log('OPENROUTER_API_KEY available:', !!process.env.OPENROUTER_API_KEY);
console.log('OPENROUTER_API_KEY length:', process.env.OPENROUTER_API_KEY?.length || 0);
console.log('OPENROUTER_API_KEY first 10 chars:', process.env.OPENROUTER_API_KEY?.substring(0, 10) + '...');

const app = express();
const PORT = process.env.PORT || 3002;

// Middleware
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  console.log(`📡 Request details:`, {
    method: req.method,
    path: req.path,
    url: req.url,
    origin: req.headers.origin,
    userAgent: req.headers['user-agent']
  });
  next();
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'ReachInbox Email Onebox API',
    version: '1.0.0',
    status: 'running',
    timestamp: new Date().toISOString(),
    endpoints: {
      sync: 'POST /api/sync',
      emails: 'GET /api/emails',
      categorize: 'POST /api/categorize',
      suggestReply: 'POST /api/suggest-reply',
      health: 'GET /api/health'
    }
  });
});

// Routes
app.use('/api', emailRoutes);

// Debug route to catch all unmatched requests
app.use('*', (req, res) => {
  console.log(`🚨 Unmatched request: ${req.method} ${req.originalUrl}`);
  res.status(404).json({
    success: false,
    error: 'Route not found',
    method: req.method,
    path: req.originalUrl,
    availableRoutes: [
      'GET /',
      'POST /api/sync',
      'GET /api/emails',
      'POST /api/categorize',
      'POST /api/suggest-reply',
      'GET /api/health'
    ]
  });
});

// Error handling middleware
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint not found',
    path: req.originalUrl
  });
});

// Initialize services and start server
async function startServer() {
  try {
    console.log('🚀 Starting ReachInbox Email Onebox...');
    
    // Try to initialize Elasticsearch, fallback to mock if it fails
    try {
      console.log('📊 Initializing Elasticsearch...');
      await initializeElasticsearch();
      console.log('✅ Elasticsearch initialized successfully');
    } catch (error) {
      console.warn('⚠️ Elasticsearch initialization failed, using mock service');
      console.warn('💡 To use real Elasticsearch: docker-compose up -d');
      
      // Switch to mock service
      const { initializeElasticsearch: mockInit } = await import('./services/mockESService');
      await mockInit();
    }
    
        // Initialize ChromaDB
        console.log('🧠 Initializing ChromaDB...');
        try {
          await initializeChromaDB();
        } catch (error) {
          console.warn('⚠️ ChromaDB initialization failed, continuing without vector database');
        }
    
    // Start email sync service
    console.log('📧 Starting email sync service...');
    const emailSyncService = new EmailSyncService();
    await emailSyncService.startSync();
    
    // Start HTTP server
    app.listen(PORT, () => {
      console.log(`✅ Server running on port ${PORT}`);
      console.log(`🌐 API available at http://localhost:${PORT}`);
      console.log(`📚 API documentation at http://localhost:${PORT}/`);
      console.log('');
      console.log('📋 Available endpoints:');
      console.log('  POST /api/sync - Trigger email sync');
      console.log('  POST /api/refresh - Force refresh latest 50 emails');
      console.log('  POST /api/reindex - Clear index and re-index all emails');
      console.log('  GET  /api/emails - Search emails');
      console.log('  POST /api/categorize - Test AI categorization');
      console.log('  POST /api/suggest-reply - Generate reply suggestions');
      console.log('  GET  /api/health - System health check');
      console.log('');
      console.log('🎯 Ready to process emails!');
    });

  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Received SIGINT, shutting down gracefully...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n🛑 Received SIGTERM, shutting down gracefully...');
  process.exit(0);
});

// Start the server
startServer();
