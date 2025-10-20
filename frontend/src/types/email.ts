export interface Email {
  id: string;
  subject: string;
  body: string;
  from: string;
  to: string;
  date: Date | string;
  accountId: string;
  folder: string;
  label: EmailLabel;
  timestamp: Date | string;
  uid?: number;
  messageId?: string;
  snippet?: string; // For display purposes
  category?: string; // For backward compatibility
}

export type EmailLabel = 'Interested' | 'Meeting Booked' | 'Not Interested' | 'Spam' | 'Out of Office';

export interface ReplySuggestion {
  text: string;
  confidence: number;
}