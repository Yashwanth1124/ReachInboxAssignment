import { Email, EmailSearchFilters, EmailSearchResult } from '../types/email';

// Mock Elasticsearch service for testing when Docker is not available
class MockElasticsearchService {
  private emails: Email[] = [];

  async initializeElasticsearch(): Promise<void> {
    console.log('📊 Using Mock Elasticsearch Service (Docker not available)');
    console.log('⚠️  This is for testing only. For production, use real Elasticsearch.');
  }

  async indexEmail(email: Email): Promise<void> {
    this.emails.push(email);
    console.log(`📧 Mock indexed email: ${email.subject} from ${email.from}`);
  }

  async bulkIndexEmails(emails: Email[]): Promise<void> {
    this.emails.push(...emails);
    console.log(`📧 Mock bulk indexed ${emails.length} emails`);
  }

  async searchEmails(filters: EmailSearchFilters): Promise<EmailSearchResult> {
    const { query, folder, account, label, limit = 50, offset = 0 } = filters;
    
    let filteredEmails = [...this.emails];

    // Apply filters
    if (query && query.trim()) {
      const searchTerm = query.toLowerCase();
      filteredEmails = filteredEmails.filter(email => 
        email.subject.toLowerCase().includes(searchTerm) ||
        email.body.toLowerCase().includes(searchTerm) ||
        email.from.toLowerCase().includes(searchTerm)
      );
    }

    if (folder) {
      filteredEmails = filteredEmails.filter(email => email.folder === folder);
    }

    if (account) {
      filteredEmails = filteredEmails.filter(email => email.accountId === account);
    }

    if (label) {
      filteredEmails = filteredEmails.filter(email => email.label === label);
    }

    // Sort by email date (newest first)
    filteredEmails.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    // Apply pagination
    const paginatedEmails = filteredEmails.slice(offset, offset + limit);

    return {
      emails: paginatedEmails,
      total: filteredEmails.length,
      took: 1
    };
  }

  async getFolders(): Promise<string[]> {
    const folders = new Set(this.emails.map(email => email.folder));
    return Array.from(folders);
  }

  async getAccounts(): Promise<string[]> {
    const accounts = new Set(this.emails.map(email => email.accountId));
    return Array.from(accounts);
  }

  async getEmailStats(): Promise<{
    total: number;
    byLabel: Record<string, number>;
    byAccount: Record<string, number>;
  }> {
    const byLabel: Record<string, number> = {};
    const byAccount: Record<string, number> = {};

    this.emails.forEach(email => {
      byLabel[email.label] = (byLabel[email.label] || 0) + 1;
      byAccount[email.accountId] = (byAccount[email.accountId] || 0) + 1;
    });

    return {
      total: this.emails.length,
      byLabel,
      byAccount
    };
  }

  async deleteEmail(emailId: string): Promise<void> {
    this.emails = this.emails.filter(email => email.id !== emailId);
    console.log(`🗑️ Mock deleted email: ${emailId}`);
  }

  async checkElasticsearchHealth(): Promise<boolean> {
    return true; // Mock is always healthy
  }
}

// Export singleton instance
export const mockESService = new MockElasticsearchService();

// Export the same interface as the real Elasticsearch service
export const initializeElasticsearch = mockESService.initializeElasticsearch.bind(mockESService);
export const indexEmail = mockESService.indexEmail.bind(mockESService);
export const bulkIndexEmails = mockESService.bulkIndexEmails.bind(mockESService);
export const searchEmails = mockESService.searchEmails.bind(mockESService);
export const getFolders = mockESService.getFolders.bind(mockESService);
export const getAccounts = mockESService.getAccounts.bind(mockESService);
export const getEmailStats = mockESService.getEmailStats.bind(mockESService);
export const deleteEmail = mockESService.deleteEmail.bind(mockESService);
export const checkElasticsearchHealth = mockESService.checkElasticsearchHealth.bind(mockESService);
