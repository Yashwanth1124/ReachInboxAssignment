// TypeScript interfaces for email-related data structures

export interface IMAPAccount {
  host: string;
  port: number;
  user: string;
  pass: string;
}

export interface Email {
  id: string;
  subject: string;
  body: string;
  from: string;
  to: string;
  date: Date;
  accountId: string;
  folder: string;
  label: EmailLabel;
  timestamp: Date;
  uid?: number;
  messageId?: string;
}

export type EmailLabel = 'Interested' | 'Meeting Booked' | 'Not Interested' | 'Spam' | 'Out of Office';

export interface EmailSearchFilters {
  query?: string;
  folder?: string;
  account?: string;
  label?: EmailLabel;
  limit?: number;
  offset?: number;
}

export interface EmailSearchResult {
  emails: Email[];
  total: number;
  took: number;
}

export interface AIResponse {
  label: EmailLabel;
  confidence?: number;
}

export interface ReplySuggestion {
  text: string;
  confidence: number;
}

export interface NotificationPayload {
  event: 'interested';
  email: Email;
  account: string;
}

export interface SlackMessage {
  text: string;
  attachments?: Array<{
    color: string;
    fields: Array<{
      title: string;
      value: string;
      short: boolean;
    }>;
  }>;
}
