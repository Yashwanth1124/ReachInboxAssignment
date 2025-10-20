import Imap from 'imap';
import { simpleParser } from 'mailparser';
import { Email, IMAPAccount } from '../types/email';
import { indexEmail } from './esService';
import { categorizeEmail } from './aiService';
import { sendNotifications } from './notifications';
import { imapBackoff } from '../utils/backoff';

interface IMAPConnection {
  account: IMAPAccount;
  client: any;
  box: any;
  isConnected: boolean;
  lastSyncTime: Date;
  lastMessageCount: number;
  pollInterval?: NodeJS.Timeout;
  idleWatchdog?: NodeJS.Timeout;
  reconnectAttempts: number;
}

export class EmailSyncService {
  private connections: IMAPConnection[] = [];
  private isRunning = false;
  private reconnectInterval: NodeJS.Timeout | null = null;
  private maxConnections = 2; // Limit to 2 connections to avoid Gmail limits

  constructor() {
    this.setupGracefulShutdown();
  }

  /**
   * Initialize and start syncing all configured IMAP accounts
   */
  async startSync(): Promise<void> {
    if (this.isRunning) {
      console.log('⚠️ Email sync is already running');
      return;
    }

    console.log('🚀 Starting email sync service...');
    this.isRunning = true;

    try {
      const accounts = this.parseIMAPAccounts();
      console.log(`📧 Found ${accounts.length} IMAP accounts to sync`);

      // Connect to accounts one by one to avoid too many simultaneous connections
      for (let i = 0; i < accounts.length && i < this.maxConnections; i++) {
        try {
          await this.connectToAccount(accounts[i]);
          // Wait between connections to avoid rate limiting
          if (i < accounts.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 2000));
          }
        } catch (error) {
          console.error(`❌ Failed to connect to ${accounts[i].user}:`, error);
          console.log(`⚠️ Continuing with other accounts...`);
        }
      }

      // Start reconnection monitoring
      this.startReconnectionMonitoring();

      console.log('✅ Email sync service started successfully');
    } catch (error) {
      console.error('❌ Failed to start email sync service:', error);
      this.isRunning = false;
      // Don't throw error, allow server to start without IMAP
      console.log('⚠️ Server will start without IMAP sync. Configure IMAP_ACCOUNTS in .env to enable email sync.');
    }
  }

  /**
   * Stop the email sync service
   */
  async stopSync(): Promise<void> {
    console.log('🛑 Stopping email sync service...');
    this.isRunning = false;

    if (this.reconnectInterval) {
      clearInterval(this.reconnectInterval);
      this.reconnectInterval = null;
    }

    // Close all connections
    const closePromises = this.connections.map(async (connection) => {
      try {
        if (connection.client && connection.isConnected) {
          // Stop IDLE mode before closing
          try {
            if (connection.client.idle && typeof connection.client.idle.stop === 'function') {
              connection.client.idle.stop();
            }
          } catch (idleError) {
            // IDLE might not be active, ignore error
          }
          
          connection.client.end();
          connection.isConnected = false;
        }
      } catch (error) {
        console.error('Error closing connection:', error);
      }
    });

    // Wait for all connections to close
    await Promise.all(closePromises);

    this.connections = [];
    console.log('✅ Email sync service stopped');
  }

  /**
   * Parse IMAP accounts from environment variable
   */
  private parseIMAPAccounts(): IMAPAccount[] {
    const accountsJson = process.env.IMAP_ACCOUNTS;
    
    if (!accountsJson) {
      throw new Error('IMAP_ACCOUNTS environment variable is not set');
    }

    try {
      const accounts = JSON.parse(accountsJson) as IMAPAccount[];
      
      if (!Array.isArray(accounts) || accounts.length === 0) {
        throw new Error('IMAP_ACCOUNTS must be a non-empty array');
      }

      // Validate account structure
      for (const account of accounts) {
        if (!account.host || !account.user || !account.pass) {
          throw new Error('Each IMAP account must have host, user, and pass properties');
        }
      }

      return accounts;
    } catch (error) {
      throw new Error(`Invalid IMAP_ACCOUNTS format: ${error}`);
    }
  }

  /**
   * Connect to a single IMAP account
   */
  private async connectToAccount(account: IMAPAccount): Promise<void> {
    try {
      console.log(`🔌 Connecting to ${account.user}@${account.host}...`);

      const client = new Imap({
        user: account.user,
        password: account.pass,
        host: account.host,
        port: account.port || 993,
        tls: true,
        tlsOptions: { rejectUnauthorized: false },
        authTimeout: 10000,
        connTimeout: 10000,
        keepalive: {
          interval: 10000,
          idleInterval: 300000,
          forceNoop: true
        }
      });

      const connection: IMAPConnection = {
        account,
        client,
        box: null,
        isConnected: false,
        lastSyncTime: new Date(),
        lastMessageCount: 0,
        reconnectAttempts: 0
      };

      // Set up event handlers
      this.setupClientEventHandlers(connection);

      // Connect and open INBOX
      await this.openConnection(connection);

      this.connections.push(connection);
      console.log(`✅ Connected to ${account.user}`);
    } catch (error) {
      console.error(`❌ Failed to connect to ${account.user}:`, error);
      throw error;
    }
  }

  /**
   * Set up event handlers for IMAP client
   */
  private setupClientEventHandlers(connection: IMAPConnection): void {
    const { client, account } = connection;

    client.on('ready', () => {
      console.log(`📬 IMAP client ready for ${account.user}`);
    });

    client.on('error', (error: Error) => {
      console.error(`❌ IMAP error for ${account.user}:`, error);
      connection.isConnected = false;
    });

    client.on('end', () => {
      console.log(`🔌 IMAP connection ended for ${account.user}`);
      connection.isConnected = false;
    });

    client.on('alert', (message: string) => {
      console.warn(`⚠️ IMAP alert for ${account.user}: ${message}`);
    });
  }

  /**
   * Open IMAP connection and set up IDLE mode
   */
  private async openConnection(connection: IMAPConnection): Promise<void> {
    return new Promise((resolve, reject) => {
      const { client, account } = connection;

      client.once('ready', () => {
        client.openBox('INBOX', true, (err: Error, box: any) => {
          if (err) {
            reject(err);
            return;
          }

          connection.box = box;
          connection.isConnected = true;
          connection.lastSyncTime = new Date();
          connection.lastMessageCount = box.messages.total;

          console.log(`📂 Opened INBOX for ${account.user} (${box.messages.total} messages)`);

          // Fetch last 30 days of emails
          this.fetchHistoricalEmails(connection)
            .then(() => {
              // Set up IDLE mode for real-time updates
              this.setupIdleMode(connection);
              resolve();
            })
            .catch(reject);
        });
      });

      client.once('error', (err: Error) => {
        reject(err);
      });

      client.connect();
    });
  }

  /**
   * Fetch the latest 50 emails (newest first)
   */
  private async fetchHistoricalEmails(connection: IMAPConnection): Promise<void> {
    const { box, account } = connection;
    
    try {
      console.log(`📥 Fetching latest emails for ${account.user}...`);
      
      const totalMessages = box.messages.total;
      const messagesToFetch = Math.min(totalMessages, 50); // Fetch latest 50 emails
      
      if (messagesToFetch > 0) {
        console.log(`📧 Fetching latest ${messagesToFetch} emails for ${account.user}`);
        
        // Fetch the latest emails using sequence numbers (not UIDs)
        // Sequence numbers are sequential starting from 1
        const startSeq = totalMessages - messagesToFetch + 1;
        const endSeq = totalMessages;
        
        console.log(`🔍 Fetching sequence ${startSeq} to ${endSeq} (latest emails)`);
        console.log(`📊 Total messages in inbox: ${totalMessages}`);
        console.log(`📧 Will fetch ${messagesToFetch} emails (sequences: ${startSeq}-${endSeq})`);
        
        await this.processEmailBatchBySequence(connection, startSeq, endSeq);
        console.log(`✅ Latest ${messagesToFetch} emails processed for ${account.user}`);
      } else {
        console.log(`📭 No emails found for ${account.user}`);
      }
      
    } catch (error) {
      console.error(`❌ Error fetching latest emails for ${account.user}:`, error);
      // Continue with real-time sync even if historical fetch fails
    }
  }

  /**
   * Process a batch of emails by sequence numbers
   */
  private async processEmailBatchBySequence(connection: IMAPConnection, startSeq: number, endSeq: number): Promise<void> {
    const { client, account } = connection;
    let successCount = 0;
    let failureCount = 0;

    console.log(`📧 Starting to process emails ${startSeq}-${endSeq} for ${account.user}...`);

    return new Promise((resolve, reject) => {
      try {
        const fetch = client.fetch(`${startSeq}:${endSeq}`, { 
          bodies: '', 
          struct: true 
        });

        fetch.on('message', async (msg: any) => {
          try {
            if (!msg.uid && msg.attributes && typeof msg.attributes.uid === 'number') {
              msg.uid = msg.attributes.uid;
            }
            console.log(`📧 Processing email seq ${msg.seqno} (UID: ${msg.uid})`);
            const email = await this.parseEmailMessage(msg, connection.box?.name || 'INBOX');
            if (email) {
              console.log(`📧 Processing email seq ${msg.seqno}: "${email.subject}" from ${email.from} (${email.date})`);
              await this.processEmail(email, account.user);
              successCount++;
            } else {
              console.log(`⚠️ Failed to parse email seq ${msg.seqno} - returned null`);
              failureCount++;
            }
          } catch (error) {
            console.error(`❌ Error processing email seq ${msg.seqno}:`, error);
            failureCount++;
          }
        });

        fetch.on('error', (err: Error) => {
          console.error(`❌ Error fetching emails for ${account.user}:`, err);
          reject(err);
        });

        fetch.on('end', () => {
          console.log(`✅ Batch processing complete for ${account.user}: ${successCount} successful, ${failureCount} failed`);
          resolve();
        });
      } catch (error) {
        console.error(`❌ Error setting up fetch for ${account.user}:`, error);
        reject(error);
      }
    });
  }

  /**
   * Process a batch of emails by UIDs (legacy method)
   */
  private async processEmailBatch(connection: IMAPConnection, uids: number[]): Promise<void> {
    const { box, account } = connection;
    let successCount = 0;
    let failureCount = 0;

    console.log(`📧 Starting to process ${uids.length} emails for ${account.user}...`);

    for (const uid of uids) {
      try {
        const email = await this.fetchEmailByUID(connection, uid);
        if (email) {
          console.log(`📧 Processing email UID ${uid}: "${email.subject}" from ${email.from} (${email.date})`);
          await this.processEmail(email, account.user);
          successCount++;
        } else {
          console.log(`⚠️ Failed to fetch email UID ${uid} - returned null`);
          failureCount++;
        }
      } catch (error) {
        console.error(`❌ Error processing email UID ${uid}:`, error);
        failureCount++;
      }
    }

    console.log(`✅ Batch processing complete for ${account.user}: ${successCount} successful, ${failureCount} failed`);
  }

  /**
   * Set up IDLE mode for real-time email updates with watchdog
   */
  private setupIdleMode(connection: IMAPConnection): void {
    const { client, box, account } = connection;

    // Clear existing watchdog
    if (connection.idleWatchdog) {
      clearTimeout(connection.idleWatchdog);
    }

    // Set up IDLE mode for real-time email detection
    const setupIdle = () => {
      if (!this.isRunning || !connection.isConnected) {
        return;
      }

      try {
        // Listen for new mail events on the client
        client.on('mail', async (numNewMsgs: number) => {
          if (!this.isRunning || !connection.isConnected) {
            return;
          }

          console.log(`📬 New mail detected for ${account.user}: ${numNewMsgs} messages`);

          try {
            // Stop IDLE to fetch new emails
            if (client.idle && typeof client.idle.stop === 'function') {
              client.idle.stop();
            }

            // Fetch the latest emails using sequence fetch API
            const startSeq = Math.max(1, box.messages.total - numNewMsgs + 1);
            const endSeq = box.messages.total;
            const fetch = client.seq.fetch(`${startSeq}:${endSeq}`, {
              bodies: '',
              struct: true
            });
            
            fetch.on('message', async (msg: any) => {
              try {
                if (!msg.uid && msg.attributes && typeof msg.attributes.uid === 'number') {
                  msg.uid = msg.attributes.uid;
                }
                const email = await this.parseEmailMessage(msg, connection.box?.name || 'INBOX');
                if (email) {
                  await this.processEmail(email, account.user);
                }
              } catch (error) {
                console.error('❌ Error processing new email:', error);
              }
            });

            fetch.on('error', (err: Error) => {
              console.error(`❌ Error fetching new emails for ${account.user}:`, err);
            });

            fetch.on('end', () => {
              connection.lastMessageCount = box.messages.total;
              connection.lastSyncTime = new Date();
              console.log(`✅ Finished processing new emails for ${account.user}`);
              
              // Restart IDLE mode after a short delay
              setTimeout(() => {
                if (this.isRunning && connection.isConnected) {
                  setupIdle();
                }
              }, 2000);
            });

          } catch (error) {
            console.error(`❌ Error processing new mail for ${account.user}:`, error);
            connection.isConnected = false;
          }
        });

        // Start IDLE mode using the correct API - check if idle method exists
        if (client.idle && typeof client.idle === 'function') {
          client.idle((err: Error) => {
            if (err) {
              console.error(`❌ IDLE error for ${account.user}:`, err);
              connection.isConnected = false;
              return;
            }
            console.log(`🔄 IDLE mode active for ${account.user} - waiting for new emails...`);
          });
        } else {
          // Fallback: Use polling if IDLE is not available
          console.log(`⚠️ IDLE not supported for ${account.user}, using polling fallback`);
          this.setupPollingFallback(connection);
        }

        // Set up watchdog to refresh IDLE every 29 minutes
        this.setupIdleWatchdog(connection);

      } catch (error) {
        console.error(`❌ Error setting up IDLE for ${account.user}:`, error);
        connection.isConnected = false;
      }
    };

    // Start IDLE mode
    setupIdle();
  }

  /**
   * Set up IDLE watchdog to refresh connection every 29 minutes
   */
  private setupIdleWatchdog(connection: IMAPConnection): void {
    // Clear existing watchdog
    if (connection.idleWatchdog) {
      clearTimeout(connection.idleWatchdog);
    }

    // Set watchdog to refresh IDLE every 29 minutes (before 30min timeout)
    connection.idleWatchdog = setTimeout(async () => {
      if (!this.isRunning || !connection.isConnected) {
        return;
      }

      try {
        console.log(`🔄 Refreshing IDLE connection for ${connection.account.user}`);
        
        // Send NOOP to keep connection alive
        if (connection.client && typeof connection.client.noop === 'function') {
          connection.client.noop();
        }

        // Restart IDLE mode
        this.setupIdleMode(connection);
      } catch (error) {
        console.error(`❌ Error refreshing IDLE for ${connection.account.user}:`, error);
        // Attempt to reconnect
        this.reconnectAccount(connection);
      }
    }, 29 * 60 * 1000); // 29 minutes
  }

  /**
   * Fallback polling method when IDLE is not supported
   */
  private setupPollingFallback(connection: IMAPConnection): void {
    const { box, account } = connection;
    
    const pollInterval = setInterval(async () => {
      if (!this.isRunning || !connection.isConnected) {
        clearInterval(pollInterval);
        return;
      }

      try {
        const currentMessageCount = box.messages.total;
        if (currentMessageCount > connection.lastMessageCount) {
          console.log(`📬 New mail detected for ${account.user}: ${currentMessageCount - connection.lastMessageCount} new messages`);
          
          // Fetch recent emails (new messages only)
          const startUID = connection.lastMessageCount + 1;
          const fetch = box.fetch(`${startUID}:*`, { 
            bodies: '', 
            struct: true
          });
          
          fetch.on('message', async (msg: any) => {
            try {
              if (!msg.uid && msg.attributes && typeof msg.attributes.uid === 'number') {
                msg.uid = msg.attributes.uid;
              }
              const email = await this.parseEmailMessage(msg, connection.box?.name || 'INBOX');
              if (email) {
                await this.processEmail(email, account.user);
              }
            } catch (error) {
              console.error('❌ Error processing new email:', error);
            }
          });

          fetch.on('error', (err: Error) => {
            console.error(`❌ Error fetching new emails for ${account.user}:`, err);
          });

          fetch.on('end', () => {
            connection.lastMessageCount = currentMessageCount;
            connection.lastSyncTime = new Date();
            console.log(`✅ Finished processing new emails for ${account.user}`);
          });
        }
      } catch (error) {
        console.error(`❌ Error in polling for ${account.user}:`, error);
        connection.isConnected = false;
      }
    }, 10000); // Poll every 10 seconds for faster updates

    console.log(`🔄 Polling fallback activated for ${account.user} (checking every 10 seconds)`);
  }

  /**
   * Check for new emails (polling fallback)
   */
  private async checkNewEmails(connection: IMAPConnection): Promise<void> {
    const { box, account } = connection;

    try {
      if (!this.isRunning || !connection.isConnected) {
        return;
      }

      const currentMessageCount = box.messages.total;
      if (currentMessageCount > connection.lastMessageCount) {
        console.log(`📬 New mail detected for ${account.user}: ${currentMessageCount - connection.lastMessageCount} new messages`);
        
        // Fetch recent emails (new messages only)
        const startUID = connection.lastMessageCount + 1;
        const fetch = box.fetch(`${startUID}:*`, { 
          bodies: '', 
          struct: true
        });
        
        fetch.on('message', async (msg: any) => {
          try {
            if (!msg.uid && msg.attributes && typeof msg.attributes.uid === 'number') {
              msg.uid = msg.attributes.uid;
            }
            const email = await this.parseEmailMessage(msg, connection.box?.name || 'INBOX');
            if (email) {
              await this.processEmail(email, account.user);
            }
          } catch (error) {
            console.error('❌ Error processing new email:', error);
          }
        });

        fetch.on('error', (err: Error) => {
          console.error(`❌ Error fetching new emails for ${account.user}:`, err);
        });

        fetch.on('end', () => {
          connection.lastMessageCount = currentMessageCount;
          connection.lastSyncTime = new Date();
          console.log(`✅ Finished processing new emails for ${account.user}`);
        });
      }
    } catch (error) {
      console.error(`❌ Error checking new emails for ${account.user}:`, error);
      connection.isConnected = false;
    }
  }

  /**
   * Fetch email by UID
   */
  private async fetchEmailByUID(connection: IMAPConnection, uid: number): Promise<Email | null> {
    return new Promise((resolve, reject) => {
      const { client } = connection;
      
      // Use client.fetch for UID-based fetching
      const fetch = client.fetch(uid, { bodies: '', struct: true });
      let email: Email | null = null;

      fetch.on('message', async (msg: any) => {
        try {
          email = await this.parseEmailMessage(msg);
        } catch (error) {
          console.error(`❌ Error parsing email UID ${uid}:`, error);
        }
      });

      fetch.on('error', reject);
      fetch.on('end', () => resolve(email));
    });
  }

  /**
   * Parse IMAP message into Email object
   */
  private async parseEmailMessage(msg: any, folderName: string = 'INBOX'): Promise<Email | null> {
    return new Promise((resolve) => {
      let buffer = '';

      msg.on('body', (stream: any) => {
        stream.on('data', (chunk: Buffer) => {
          buffer += chunk.toString();
        });
        stream.on('end', async () => {
          try {
            const parsed = await simpleParser(buffer);
            
            if (!parsed.from || !parsed.subject) {
              console.log(`⚠️ Skipping email - missing from or subject: from=${parsed.from}, subject=${parsed.subject}`);
              resolve(null);
              return;
            }

            // Helper function to extract email address from AddressObject
            const getEmailAddress = (addressObj: any): string => {
              if (!addressObj) return '';
              if (Array.isArray(addressObj)) {
                return addressObj[0]?.address || addressObj[0]?.text || '';
              }
              return addressObj.address || addressObj.text || '';
            };

            const email: Email = {
              id: `email-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
              subject: parsed.subject || 'No Subject',
              body: parsed.text || parsed.html || '',
              from: getEmailAddress(parsed.from) || 'Unknown',
              to: getEmailAddress(parsed.to) || '',
              date: parsed.date || new Date(),
              accountId: '', // Will be set by caller
              folder: folderName,
              label: 'Not Interested', // Will be updated by AI
              timestamp: new Date(),
              uid: msg.uid,
              messageId: parsed.messageId
            };

            resolve(email);
          } catch (error) {
            console.error(`❌ Error parsing email UID ${msg.uid}:`, error);
            resolve(null);
          }
        });
      });

      msg.on('end', () => {
        // This will be handled by the body stream end event
      });
    });
  }

  /**
   * Process a single email (categorize, index, notify)
   */
  private async processEmail(email: Email, accountId: string): Promise<void> {
    try {
      // Set account ID
      email.accountId = accountId;

      // Ensure stable ID to prevent duplicates across syncs
      if (email.messageId && email.messageId.trim()) {
        email.id = email.messageId;
      } else if (typeof email.uid === 'number') {
        email.id = `${accountId}:${email.folder}:${email.uid}`;
      }

      // Categorize email using AI
      const isJobOffer = email.subject.match(/job|hire|position|urgent|apply|salary/i) || 
                   email.body.match(/\$|dollars|salary|bonus|hiring|remote|full-time/i);

email.label = isJobOffer ? 'Interested' : 'Not Interested';
console.log(`🤖 JOB DETECTOR: ${email.label} (${email.subject})`);

      // Index in Elasticsearch
      await indexEmail(email);

      // Send notifications if interested
      if (email.label === 'Interested') {
        await sendNotifications(email, accountId);
      }

      console.log(`📧 Processed email: ${email.subject} (${email.label})`);
      
    } catch (error) {
      console.error(`❌ Error processing email "${email.subject}":`, error);
      // Don't rethrow - continue processing other emails
    }
  }

  /**
   * Reconnect a specific account with exponential backoff
   */
  private async reconnectAccount(connection: IMAPConnection): Promise<void> {
    try {
      await imapBackoff.execute(async () => {
        console.log(`🔄 Reconnecting ${connection.account.user} (attempt ${connection.reconnectAttempts + 1})...`);
        
        // Close existing connection
        if (connection.client) {
          try {
            connection.client.end();
          } catch (error) {
            // Ignore close errors
          }
        }

        // Reset connection state
        connection.isConnected = false;
        connection.client = null;
        connection.box = null;

        // Attempt to reconnect
        await this.connectToAccount(connection.account);
        
        if (connection.isConnected) {
          connection.reconnectAttempts = 0;
          console.log(`✅ Successfully reconnected ${connection.account.user}`);
        } else {
          throw new Error('Connection failed');
        }
      }, `IMAP reconnection for ${connection.account.user}`);
    } catch (error) {
      connection.reconnectAttempts++;
      console.error(`❌ Failed to reconnect ${connection.account.user} after ${connection.reconnectAttempts} attempts:`, error);
      
      // If too many attempts, mark as failed and stop trying
      if (connection.reconnectAttempts >= 5) {
        console.error(`❌ Giving up on ${connection.account.user} after 5 failed attempts`);
        connection.isConnected = false;
      }
    }
  }

  /**
   * Start reconnection monitoring
   */
  private startReconnectionMonitoring(): void {
    this.reconnectInterval = setInterval(async () => {
      if (!this.isRunning) return;

      for (const connection of this.connections) {
        if (!connection.isConnected) {
          await this.reconnectAccount(connection);
        }
      }
    }, 120000); // Check every 2 minutes instead of 1 minute
  }

  /**
   * Setup graceful shutdown
   */
  private setupGracefulShutdown(): void {
    const shutdown = async () => {
      console.log('🛑 Received shutdown signal, stopping email sync...');
      await this.stopSync();
      process.exit(0);
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  }

  /**
   * Get sync status
   */
  getSyncStatus(): {
    isRunning: boolean;
    connections: Array<{
      account: string;
      isConnected: boolean;
      lastSyncTime: Date;
    }>;
  } {
    return {
      isRunning: this.isRunning,
      connections: this.connections.map(conn => ({
        account: conn.account.user,
        isConnected: conn.isConnected,
        lastSyncTime: conn.lastSyncTime
      }))
    };
  }

  /**
   * Manually trigger sync for all accounts
   */
  async triggerSync(): Promise<void> {
    console.log('🔄 Manual sync triggered');
    
    for (const connection of this.connections) {
      if (connection.isConnected && connection.box) {
        try {
          await this.fetchHistoricalEmails(connection);
        } catch (error) {
          console.error(`❌ Error in manual sync for ${connection.account.user}:`, error);
        }
      }
    }
  }

  /**
   * Force refresh latest 50 emails for all accounts
   */
  async refreshLatestEmails(): Promise<void> {
    console.log('🔄 Force refreshing latest 50 emails for all accounts...');
    
    for (const connection of this.connections) {
      if (connection.isConnected && connection.box) {
        try {
          console.log(`📧 Refreshing latest emails for ${connection.account.user}...`);
          await this.fetchHistoricalEmails(connection);
        } catch (error) {
          console.error(`❌ Error refreshing emails for ${connection.account.user}:`, error);
        }
      }
    }
    
    console.log('✅ Latest emails refresh completed');
  }
}