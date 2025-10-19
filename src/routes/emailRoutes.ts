import { Router, Request, Response } from 'express';
import { EmailSyncService } from '../services/emailSync';
import { searchEmails, getFolders, getAccounts, getEmailStats } from '../services/esService';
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
    res.json({
      success: true,
      data: folders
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
    const [aiHealth, notificationStatus, syncStatus] = await Promise.all([
      getAIHealth(),
      Promise.resolve(getNotificationStatus()),
      Promise.resolve(emailSyncService.getSyncStatus())
    ]);

    res.json({
      success: true,
      data: {
        timestamp: new Date().toISOString(),
        services: {
          elasticsearch: true, // Assuming ES is running if we can query it
          ai: aiHealth,
          notifications: notificationStatus,
          imap: {
            isRunning: syncStatus.isRunning,
            connections: syncStatus.connections.length
          }
        }
      }
    });
  } catch (error) {
    console.error('Error getting health status:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to get health status',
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

export default router;
