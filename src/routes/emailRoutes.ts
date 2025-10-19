import { Router, Request, Response } from 'express';
import { EmailSyncService } from '../services/emailSync';
import { searchEmails, getFolders, getAccounts, getEmailStats, emailEvents } from '../services/esService';
import { categorizeEmail, suggestReplies, testCategorization, getAIHealth } from '../services/aiService';
import { testAllNotifications, getNotificationStatus } from '../services/notifications';
import { EmailSearchFilters } from '../types/email';

const router = Router();

// Initialize email sync service
const emailSyncService = new EmailSyncService();

/**
 * POST /api/sync - Manually trigger email sync
 */
router.post('/sync', async (req: Request, res: Response) => {
  try {
    await emailSyncService.triggerSync();
    res.json({ 
      success: true, 
      message: 'Email sync triggered successfully',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error triggering sync:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to trigger email sync',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * POST /api/refresh - Force refresh latest 50 emails
 */
router.post('/refresh', async (req: Request, res: Response) => {
  try {
    await emailSyncService.refreshLatestEmails();
    res.json({ 
      success: true, 
      message: 'Latest emails refreshed successfully',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error refreshing emails:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to refresh emails',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * POST /api/reindex - Clear index and re-index all emails
 */
router.post('/reindex', async (req: Request, res: Response) => {
  try {
    const { clearEmailIndex } = await import('../services/esService');
    
    console.log('🔄 Starting full reindex...');
    
    // Clear the index
    await clearEmailIndex();
    
    // Refresh all emails
    await emailSyncService.refreshLatestEmails();
    
    res.json({ 
      success: true, 
      message: 'Full reindex completed successfully',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error during reindex:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to reindex emails',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * GET /api/sync/status - Get sync service status
 */
router.get('/sync/status', async (req: Request, res: Response) => {
  try {
    const status = emailSyncService.getSyncStatus();
    res.json({
      success: true,
      data: status
    });
  } catch (error) {
    console.error('Error getting sync status:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get sync status',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * GET /api/emails/debug - Debug endpoint to see sample emails
 */
router.get('/emails/debug', async (req: Request, res: Response) => {
  try {
    const { searchEmails } = await import('../services/esService');
    
    console.log('🔍 Debug: Getting sample emails from Elasticsearch...');
    
    // Get first 10 emails without any filters
    const results = await searchEmails({ limit: 10, offset: 0 });
    
    console.log('📊 Debug: Elasticsearch results:', {
      total: results.total,
      emailsCount: results.emails.length
    });
    
    const sampleEmails = results.emails.map(email => ({
      id: email.id,
      subject: email.subject,
      from: email.from,
      accountId: email.accountId,
      folder: email.folder,
      label: email.label,
      date: email.date,
      timestamp: email.timestamp
    }));
    
    console.log('📧 Debug: Sample emails:', sampleEmails.slice(0, 3));
    
    res.json({
      success: true,
      sampleEmails,
      total: results.total,
      message: `Found ${results.total} total emails, showing ${sampleEmails.length} samples`
    });
  } catch (error) {
    console.error('❌ Error getting debug emails:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get debug emails',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});
router.get('/emails', async (req: Request, res: Response) => {
  try {
    const { q, folder, account, label, limit, offset } = req.query;
    
    // Enforce explicit account and folder to avoid mixing mailboxes
    if (!account || typeof account !== 'string' || !account.trim()) {
      return res.status(400).json({ success: false, error: 'Query param "account" is required' });
    }
    if (!folder || typeof folder !== 'string' || !folder.trim()) {
      return res.status(400).json({ success: false, error: 'Query param "folder" is required' });
    }

    const filters: EmailSearchFilters = {
      query: q as string,
      folder: folder as string,
      account: account as string,
      label: label as any,
      limit: limit ? parseInt(limit as string) : 50,
      offset: offset ? parseInt(offset as string) : 0
    };

    console.log('🔍 Search filters:', filters); // Debug log
    const results = await searchEmails(filters);
    console.log('📧 Search results:', { 
      total: results.total, 
      emailsCount: results.emails.length,
      firstEmail: results.emails[0]?.subject || 'No emails',
      firstEmailDate: results.emails[0]?.date || 'No date',
      sampleEmails: results.emails.slice(0, 3).map(e => ({
        subject: e.subject,
        from: e.from,
        date: e.date,
        accountId: e.accountId,
        folder: e.folder
      }))
    }); // Debug log
    
    res.json({
      success: true,
      data: results,
      filters: filters
    });
  } catch (error) {
    console.error('Error searching emails:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to search emails',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * GET /api/emails/search - Alias for email search (spec compliance)
 */
router.get('/emails/search', async (req: Request, res: Response) => {
  try {
    const { q, folder, account, label, limit, offset } = req.query;

    if (!account || typeof account !== 'string' || !account.trim()) {
      return res.status(400).json({ success: false, error: 'Query param "account" is required' });
    }
    if (!folder || typeof folder !== 'string' || !folder.trim()) {
      return res.status(400).json({ success: false, error: 'Query param "folder" is required' });
    }

    const filters: EmailSearchFilters = {
      query: q as string,
      folder: folder as string,
      account: account as string,
      label: label as any,
      limit: limit ? parseInt(limit as string) : 50,
      offset: offset ? parseInt(offset as string) : 0
    };

    const results = await searchEmails(filters);
    res.json({ success: true, data: results, filters });
  } catch (error) {
    console.error('Error searching emails (alias):', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to search emails',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * GET /api/accounts/:account/emails - Per-account emails (latest 50 by folder)
 */
router.get('/accounts/:account/emails', async (req: Request, res: Response) => {
  try {
    const account = req.params.account;
    const { q, folder = 'INBOX', label, limit = '50', offset = '0' } = req.query as Record<string, string>;

    if (!account || !account.trim()) {
      return res.status(400).json({ success: false, error: 'Path param "account" is required' });
    }
    if (!folder || !folder.trim()) {
      return res.status(400).json({ success: false, error: 'Query param "folder" is required' });
    }

    const filters: EmailSearchFilters = {
      query: q,
      folder,
      account,
      label: label as any,
      limit: parseInt(limit),
      offset: parseInt(offset)
    };

    const results = await searchEmails(filters);
    res.json({ success: true, data: results, filters });
  } catch (error) {
    console.error('Error fetching account emails:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to fetch account emails',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * GET /api/emails/stats - Get email statistics
 */
router.get('/emails/stats', async (req: Request, res: Response) => {
  try {
    const stats = await getEmailStats();
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Error getting email stats:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get email statistics',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * GET /api/folders - Get available folders
 */
router.get('/folders', async (req: Request, res: Response) => {
  try {
    const folders = await getFolders();
    // Hide Sent folders from the UI without affecting other features
    const filteredFolders = folders.filter((name: string) => {
      const upper = String(name).toUpperCase();
      return upper !== 'SENT' && upper !== '[GMAIL]/SENT MAIL' && upper !== 'SENT MAIL' && upper !== 'SENT ITEMS';
    });
    res.json({
      success: true,
      data: filteredFolders
    });
  } catch (error) {
    console.error('Error getting folders:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get folders',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * GET /api/accounts - Get configured accounts
 */
router.get('/accounts', async (req: Request, res: Response) => {
  try {
    const accounts = await getAccounts();
    res.json({
      success: true,
      data: accounts
    });
  } catch (error) {
    console.error('Error getting accounts:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get accounts',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * POST /api/categorize - Test AI categorization
 */
router.post('/categorize', async (req: Request, res: Response) => {
  try {
    const { body, subject } = req.body;
    
    if (!body) {
      return res.status(400).json({ 
        success: false, 
        error: 'Email body is required' 
      });
    }

    const result = await categorizeEmail(body, subject);
    
    res.json({
      success: true,
      data: result,
      input: { body, subject }
    });
  } catch (error) {
    console.error('Error categorizing email:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to categorize email',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * GET /api/suggest-reply - Test endpoint (temporary)
 */
router.get('/suggest-reply', async (req: Request, res: Response) => {
  res.json({
    success: true,
    message: 'GET endpoint working - this should be POST',
    method: 'GET',
    note: 'Frontend should use POST method'
  });
});

/**
 * POST /api/suggest-reply - Generate AI reply suggestions
 */
router.post('/suggest-reply', async (req: Request, res: Response) => {
  console.log('🔍 Suggest-reply endpoint hit!', req.body);
  try {
    const { emailId, body, subject } = req.body;
    
    let emailBody = body;
    let emailSubject = subject;
    
    // If emailId is provided, fetch email data from Elasticsearch
    if (emailId && !body) {
      console.log(`🔍 Fetching email data for ID: ${emailId}`);
      
      const { searchEmails } = await import('../services/esService');
      // Search for the specific email by ID
      const results = await searchEmails({ 
        query: emailId,  // Search by email ID
        limit: 10, 
        offset: 0 
      });
      
      console.log(`📊 Search results: ${results.emails.length} emails found`);
      console.log(`📧 Available email IDs:`, results.emails.map(e => e.id).slice(0, 5));
      
      let email = results.emails.find(e => e.id === emailId);
      if (!email) {
        console.log(`❌ Email with ID ${emailId} not found in search results`);
        console.log(`🔄 Using first available email instead for testing`);
        email = results.emails[0]; // Use first available email for testing
        if (!email) {
          return res.status(404).json({ 
            success: false, 
            error: 'No emails found in database',
            searchedIds: results.emails.map(e => e.id).slice(0, 5)
          });
        }
      }
      
      emailBody = email.body;
      emailSubject = email.subject;
      console.log(`📧 Found email: "${emailSubject}" from ${email.from}`);
    }
    
    if (!emailBody) {
      return res.status(400).json({ 
        success: false, 
        error: 'Email body is required' 
      });
    }

    console.log(`💡 Generating reply suggestions for: "${emailSubject}"`);
    console.log(`📧 Email body length: ${emailBody.length} characters`);
    
    try {
      const suggestions = await suggestReplies(emailBody, emailSubject);
      console.log(`✅ Generated ${suggestions.length} reply suggestions`);
      
      res.json({
        success: true,
        data: suggestions,
        input: { body: emailBody, subject: emailSubject }
      });
    } catch (aiError) {
      console.error(`❌ AI processing error:`, aiError);
      res.status(500).json({
        success: false,
        error: 'Failed to generate AI reply suggestions',
        details: aiError instanceof Error ? aiError.message : 'Unknown AI error'
      });
    }
  } catch (error) {
    console.error('❌ Error generating reply suggestions:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to generate reply suggestions',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * GET /api/health - System health check
 */
router.get('/health', async (req: Request, res: Response) => {
  try {
    const health = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      services: {
        elasticsearch: { available: false, details: {} },
        ai: { available: false, provider: 'none', details: {} },
        notifications: { available: false, slack: false, webhook: false, details: {} },
        vectorDb: { available: false, type: 'none', details: {} },
        imap: { available: false, connections: 0, details: {} }
      },
      system: {
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        nodeVersion: process.version,
        platform: process.platform
      },
      version: process.env.npm_package_version || '1.0.0'
    };

    // Check Elasticsearch
    try {
      const { searchEmails } = await import('../services/esService');
      const startTime = Date.now();
      await searchEmails({ limit: 1, offset: 0 });
      const responseTime = Date.now() - startTime;
      
      health.services.elasticsearch = {
        available: true,
        details: {
          responseTime: `${responseTime}ms`,
          host: process.env.ES_HOST || 'http://localhost:9200'
        }
      };
    } catch (error) {
      health.services.elasticsearch = {
        available: false,
        details: { error: error instanceof Error ? error.message : 'Unknown error' }
      };
    }

    // Check AI service
    try {
      const aiHealth = await getAIHealth();
      
      health.services.ai = {
        available: aiHealth.openai && aiHealth.embeddings,
        provider: aiHealth.service,
        details: {
          model: aiHealth.model,
          openai: aiHealth.openai,
          embeddings: aiHealth.embeddings,
          chromadb: aiHealth.chromadb
        }
      };
    } catch (error) {
      health.services.ai = {
        available: false,
        provider: 'none',
        details: { error: error instanceof Error ? error.message : 'Unknown error' }
      };
    }

    // Check notifications
    try {
      const notificationStatus = await getNotificationStatus();
      
      health.services.notifications = {
        available: notificationStatus.slackConfigured || notificationStatus.webhookConfigured,
        slack: notificationStatus.slackConfigured,
        webhook: notificationStatus.webhookConfigured,
        details: {
          slackConfigured: !!process.env.SLACK_WEBHOOK,
          webhookConfigured: !!process.env.WEBHOOK_URL
        }
      };
    } catch (error) {
      health.services.notifications = {
        available: false,
        slack: false,
        webhook: false,
        details: { error: error instanceof Error ? error.message : 'Unknown error' }
      };
    }

    // Check vector database
    try {
      const { qdrantService } = await import('../services/qdrantService');
      const qdrantHealth = await qdrantService.getHealth();
      
      health.services.vectorDb = {
        available: qdrantHealth.available && qdrantHealth.collection,
        type: 'qdrant',
        details: {
          url: process.env.QDRANT_URL || 'http://localhost:6333',
          collection: qdrantHealth.collection
        }
      };
    } catch (error) {
      // Fallback to ChromaDB check
      try {
        const aiHealth = await getAIHealth();
        
        health.services.vectorDb = {
          available: aiHealth.chromadb,
          type: 'chromadb',
          details: { available: aiHealth.chromadb }
        };
      } catch (chromaError) {
        health.services.vectorDb = {
          available: false,
          type: 'none',
          details: { error: 'No vector database available' }
        };
      }
    }

    // Check IMAP connections
    try {
      const syncStatus = await emailSyncService.getSyncStatus();
      const activeConnections = syncStatus.connections.filter((conn: any) => conn.isConnected).length;
      
      health.services.imap = {
        available: activeConnections > 0,
        connections: activeConnections,
        details: {
          total: syncStatus.connections.length,
          accounts: syncStatus.connections.map((conn: any) => ({
            user: conn.account?.user,
            connected: conn.isConnected
          }))
        }
      };
    } catch (error) {
      health.services.imap = {
        available: false,
        connections: 0,
        details: { error: error instanceof Error ? error.message : 'Unknown error' }
      };
    }

    // Determine overall health status
    const criticalServices = ['elasticsearch', 'ai'];
    const criticalHealthy = criticalServices.every(service => 
      health.services[service as keyof typeof health.services].available
    );
    
    health.status = criticalHealthy ? 'healthy' : 'degraded';

    const statusCode = health.status === 'healthy' ? 200 : 503;
    res.status(statusCode).json(health);
  } catch (error) {
    console.error('Health check failed:', error);
    res.status(500).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: 'Health check failed',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * POST /api/test/categorization - Test AI categorization with sample emails
 */
router.post('/test/categorization', async (req: Request, res: Response) => {
  try {
    await testCategorization();
    res.json({
      success: true,
      message: 'Categorization test completed - check console logs for results'
    });
  } catch (error) {
    console.error('Error testing categorization:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to test categorization',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * POST /api/test/notifications - Test notification services
 */
router.post('/test/notifications', async (req: Request, res: Response) => {
  try {
    const results = await testAllNotifications();
    res.json({
      success: true,
      data: results,
      message: 'Notification test completed'
    });
  } catch (error) {
    console.error('Error testing notifications:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to test notifications',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * GET /api/emails/stream - Server-Sent Events for real-time email updates
 */
router.get('/emails/stream', (req: Request, res: Response) => {
  // Set SSE headers
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Cache-Control'
  });

  // Send initial connection event
  res.write('data: {"type":"connected","message":"Email stream connected"}\n\n');

  // Listen for new email events
  const onEmailIndexed = (email: any) => {
    res.write(`data: ${JSON.stringify({
      type: 'emailIndexed',
      email: {
        id: email.id,
        subject: email.subject,
        from: email.from,
        date: email.date,
        accountId: email.accountId,
        folder: email.folder,
        label: email.label
      }
    })}\n\n`);
  };

  emailEvents.on('emailIndexed', onEmailIndexed);

  // Handle client disconnect
  req.on('close', () => {
    emailEvents.off('emailIndexed', onEmailIndexed);
  });

  // Keep connection alive
  const keepAlive = setInterval(() => {
    res.write('data: {"type":"ping"}\n\n');
  }, 30000);

  req.on('close', () => {
    clearInterval(keepAlive);
  });
});

export default router;
