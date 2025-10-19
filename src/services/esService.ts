import { Client } from '@elastic/elasticsearch';
import { EventEmitter } from 'events';
import { Email, EmailSearchFilters, EmailSearchResult } from '../types/email';

// Event emitter for real-time updates
export const emailEvents = new EventEmitter();

const client = new Client({ 
  node: process.env.ES_HOST || 'http://localhost:9200',
  auth: process.env.ES_USERNAME && process.env.ES_PASSWORD ? {
    username: process.env.ES_USERNAME,
    password: process.env.ES_PASSWORD
  } : undefined
});

const EMAIL_INDEX = 'emails';

/**
 * Clear all emails from the index
 */
export async function clearEmailIndex(): Promise<void> {
  try {
    console.log('🗑️ Clearing email index...');
    await client.deleteByQuery({
      index: EMAIL_INDEX,
      body: {
        query: {
          match_all: {}
        }
      }
    });
    console.log('✅ Email index cleared successfully');
  } catch (error) {
    console.error('❌ Error clearing email index:', error);
    throw error;
  }
}
export async function initializeElasticsearch(): Promise<void> {
  try {
    // Check if index exists
    const indexExists = await client.indices.exists({ index: EMAIL_INDEX });
    
    if (!indexExists) {
      console.log('Creating Elasticsearch index...');
      await client.indices.create({
        index: EMAIL_INDEX,
        body: {
          settings: {
            number_of_shards: 1,
            number_of_replicas: 0,
            analysis: {
              analyzer: {
                email_analyzer: {
                  type: 'custom',
                  tokenizer: 'standard',
                  filter: ['lowercase', 'stop']
                }
              }
            }
          },
          mappings: {
            properties: {
              subject: { 
                type: 'text',
                analyzer: 'email_analyzer',
                fields: {
                  keyword: { type: 'keyword' }
                }
              },
              body: { 
                type: 'text',
                analyzer: 'email_analyzer'
              },
              from: { 
                type: 'keyword',
                fields: {
                  text: { type: 'text', analyzer: 'email_analyzer' }
                }
              },
              to: { type: 'keyword' },
              accountId: { type: 'keyword' },
              folder: { type: 'keyword' },
              label: { type: 'keyword' },
              date: { type: 'date' },
              timestamp: { type: 'date' },
              uid: { type: 'long' },
              messageId: { type: 'keyword' }
            }
          }
        }
      });
      console.log('✅ Elasticsearch index created successfully');
    } else {
      console.log('✅ Elasticsearch index already exists');
    }
  } catch (error) {
    console.error('❌ Error initializing Elasticsearch:', error);
    console.error('Error details:', JSON.stringify(error, null, 2));
    throw error;
  }
}

/**
 * Index a single email document
 */
export async function indexEmail(email: Email): Promise<void> {
  try {
    await client.index({
      index: EMAIL_INDEX,
      id: email.id,
      body: {
        ...email,
        timestamp: new Date()
      }
    });
    console.log(`📧 Indexed email: ${email.subject} from ${email.from}`);
    
    // Emit event for real-time updates
    emailEvents.emit('emailIndexed', email);
  } catch (error) {
    console.error('❌ Error indexing email:', error);
    throw error;
  }
}

/**
 * Bulk index multiple emails
 */
export async function bulkIndexEmails(emails: Email[]): Promise<void> {
  if (emails.length === 0) return;

  try {
    const body = emails.flatMap(email => [
      { index: { _index: EMAIL_INDEX, _id: email.id } },
      { ...email, timestamp: new Date() }
    ]);

    await client.bulk({ body });
    console.log(`📧 Bulk indexed ${emails.length} emails`);
  } catch (error) {
    console.error('❌ Error bulk indexing emails:', error);
    throw error;
  }
}

/**
 * Ensure the emails index exists
 */
export async function ensureIndexExists(): Promise<void> {
  try {
    const indexExists = await client.indices.exists({ index: EMAIL_INDEX });
    if (!indexExists) {
      console.log('Index does not exist, creating it...');
      await initializeElasticsearch();
    }
  } catch (error) {
    console.error('❌ Error ensuring index exists:', error);
    throw error;
  }
}

/**
 * Search emails with filters and pagination
 */
export async function searchEmails(filters: EmailSearchFilters): Promise<EmailSearchResult> {
  try {
    // Ensure index exists before searching
    await ensureIndexExists();
    
    const { query, folder, account, label, limit = 50, offset = 0 } = filters;
    const fetchSize = limit;

    // Build search query
    const searchBody: any = {
      query: {
        bool: {
          must: [],
          filter: []
        }
      },
      from: offset,
      size: fetchSize,
      sort: [
        { date: { order: 'desc' } }
      ],
      highlight: {
        fields: {
          subject: {},
          body: { fragment_size: 150 }
        }
      }
    };

    // Add text search
    if (query && query.trim()) {
      searchBody.query.bool.must.push({
        multi_match: {
          query: query.trim(),
          fields: ['subject^2', 'body', 'from.text'],
          type: 'best_fields',
          fuzziness: 'AUTO'
        }
      });
    } else {
      searchBody.query.bool.must.push({ match_all: {} });
    }

    // Add filters
    if (folder) {
      console.log('🔍 Adding folder filter:', folder); // Debug log
      searchBody.query.bool.filter.push({ term: { folder } });
    }
    if (account) {
      console.log('🔍 Adding account filter:', account); // Debug log
      searchBody.query.bool.filter.push({ term: { accountId: account } });
    }
    if (label) {
      console.log('🔍 Adding label filter:', label); // Debug log
      searchBody.query.bool.filter.push({ term: { label } });
    }

    console.log('🔍 Elasticsearch query:', JSON.stringify(searchBody, null, 2)); // Debug log

    const response = await client.search({
      index: EMAIL_INDEX,
      body: searchBody
    });

    console.log('📊 Elasticsearch response:', {
      total: response.body.hits.total.value,
      hits: response.body.hits.hits.length,
      took: response.body.took
    }); // Debug log

    const emails = response.body.hits.hits.map((hit: any) => ({
      ...hit._source,
      highlights: hit.highlight
    }));

    // Return the top results directly (no de-duplication)
    const uniqueEmails = emails;

    return {
      emails: uniqueEmails,
      total: response.body.hits.total.value,
      took: response.body.took
    };
  } catch (error) {
    console.error('❌ Error searching emails:', error);
    throw error;
  }
}

/**
 * Get unique folders across all accounts
 */
export async function getFolders(): Promise<string[]> {
  try {
    const response = await client.search({
      index: EMAIL_INDEX,
      body: {
        size: 0,
        aggs: {
          folders: {
            terms: {
              field: 'folder',
              size: 100
            }
          }
        }
      }
    });

    return response.body.aggregations.folders.buckets.map((bucket: any) => bucket.key);
  } catch (error) {
    console.error('❌ Error getting folders:', error);
    return [];
  }
}

/**
 * Get unique accounts
 */
export async function getAccounts(): Promise<string[]> {
  try {
    const response = await client.search({
      index: EMAIL_INDEX,
      body: {
        size: 0,
        aggs: {
          accounts: {
            terms: {
              field: 'accountId',
              size: 100
            }
          }
        }
      }
    });

    return response.body.aggregations.accounts.buckets.map((bucket: any) => bucket.key);
  } catch (error) {
    console.error('❌ Error getting accounts:', error);
    return [];
  }
}

/**
 * Get email statistics
 */
export async function getEmailStats(): Promise<{
  total: number;
  byLabel: Record<string, number>;
  byAccount: Record<string, number>;
}> {
  try {
    const response = await client.search({
      index: EMAIL_INDEX,
      body: {
        size: 0,
        aggs: {
          by_label: {
            terms: { field: 'label', size: 10 }
          },
          by_account: {
            terms: { field: 'accountId', size: 10 }
          }
        }
      }
    });

    const byLabel: Record<string, number> = {};
    response.body.aggregations.by_label.buckets.forEach((bucket: any) => {
      byLabel[bucket.key] = bucket.doc_count;
    });

    const byAccount: Record<string, number> = {};
    response.body.aggregations.by_account.buckets.forEach((bucket: any) => {
      byAccount[bucket.key] = bucket.doc_count;
    });

    return {
      total: response.body.hits.total.value,
      byLabel,
      byAccount
    };
  } catch (error) {
    console.error('❌ Error getting email stats:', error);
    return { total: 0, byLabel: {}, byAccount: {} };
  }
}

/**
 * Delete email by ID
 */
export async function deleteEmail(emailId: string): Promise<void> {
  try {
    await client.delete({
      index: EMAIL_INDEX,
      id: emailId
    });
    console.log(`🗑️ Deleted email: ${emailId}`);
  } catch (error) {
    console.error('❌ Error deleting email:', error);
    throw error;
  }
}

/**
 * Check Elasticsearch health
 */
export async function checkElasticsearchHealth(): Promise<boolean> {
  try {
    const response = await client.cluster.health();
    return response.body.status === 'green' || response.body.status === 'yellow';
  } catch (error) {
    console.error('❌ Elasticsearch health check failed:', error);
    return false;
  }
}
