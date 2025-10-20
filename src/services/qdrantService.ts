/**
 * Qdrant Vector Database Service
 * Alternative to ChromaDB for RAG functionality
 */

import { EmailLabel, ReplySuggestion } from '../types/email';

interface QdrantPoint {
  id: string;
  vector: number[];
  payload: {
    text: string;
    category: string;
    metadata?: any;
  };
}

interface QdrantCollection {
  name: string;
  vectors: {
    size: number;
    distance: string;
  };
}

class QdrantService {
  private baseUrl: string;
  private collectionName = 'email_replies';
  private isInitialized = false;

  constructor() {
    this.baseUrl = process.env.QDRANT_URL || 'http://localhost:6333';
  }

  /**
   * Initialize Qdrant service
   */
  async initialize(): Promise<void> {
    try {
      console.log('🔗 Initializing Qdrant service...');
      
      // Check if Qdrant is available
      const healthResponse = await fetch(`${this.baseUrl}/health`);
      if (!healthResponse.ok) {
        throw new Error('Qdrant service not available');
      }

      // Create collection if it doesn't exist
      await this.createCollection();
      
      // Seed with initial data
      await this.seedInitialData();
      
      this.isInitialized = true;
      console.log('✅ Qdrant service initialized successfully');
    } catch (error) {
      console.error('❌ Failed to initialize Qdrant service:', error);
      throw error;
    }
  }

  /**
   * Create collection for email replies
   */
  private async createCollection(): Promise<void> {
    const collection: QdrantCollection = {
      name: this.collectionName,
      vectors: {
        size: 1536, // Embedding size for ada-002 compatible models
        distance: 'Cosine'
      }
    };

    try {
      // Check if collection exists
      const existsResponse = await fetch(`${this.baseUrl}/collections/${this.collectionName}`);
      if (existsResponse.ok) {
        console.log('📦 Qdrant collection already exists');
        return;
      }

      // Create collection
      const response = await fetch(`${this.baseUrl}/collections`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(collection)
      });

      if (!response.ok) {
        throw new Error(`Failed to create collection: ${response.statusText}`);
      }

      console.log('📦 Qdrant collection created successfully');
    } catch (error) {
      console.error('❌ Error creating Qdrant collection:', error);
      throw error;
    }
  }

  /**
   * Seed initial data for RAG
   */
  private async seedInitialData(): Promise<void> {
    const initialData = [
      {
        text: "Thank you for your interest! I'd be happy to schedule a meeting to discuss your requirements. You can book a time that works for you at: https://cal.com/example",
        category: "meeting_booking"
      },
      {
        text: "I appreciate your inquiry about our services. Based on your needs, I recommend our premium package which includes all the features you mentioned. Would you like to see a detailed proposal?",
        category: "interested_response"
      },
      {
        text: "Thank you for reaching out. While we appreciate your interest, we're not currently looking for new partnerships at this time. We'll keep your information on file for future opportunities.",
        category: "not_interested_response"
      },
      {
        text: "I'm currently out of the office and will return on [DATE]. For urgent matters, please contact my assistant at [EMAIL]. I'll respond to your email upon my return.",
        category: "out_of_office"
      }
    ];

    try {
      // Generate embeddings for initial data
      const embeddings = await this.generateEmbeddings(initialData.map(item => item.text));
      
      // Prepare points for Qdrant
      const points: QdrantPoint[] = initialData.map((item, index) => ({
        id: `initial_${index}`,
        vector: embeddings[index],
        payload: {
          text: item.text,
          category: item.category,
          metadata: { source: 'initial_seed' }
        }
      }));

      // Insert points
      const response = await fetch(`${this.baseUrl}/collections/${this.collectionName}/points`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          points: points
        })
      });

      if (!response.ok) {
        throw new Error(`Failed to seed data: ${response.statusText}`);
      }

      console.log('🌱 Qdrant seeded with initial data');
    } catch (error) {
      console.error('❌ Error seeding Qdrant data:', error);
      // Don't throw - this is not critical
    }
  }

  /**
   * Generate embeddings using OpenRouter API
   */
  private async generateEmbeddings(texts: string[]): Promise<number[][]> {
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      throw new Error('No API key available for embeddings');
    }

    const response = await fetch('https://openrouter.ai/api/v1/embeddings', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'http://localhost:3001',
        'X-Title': 'ReachInbox Email Onebox'
      },
      body: JSON.stringify({
        model: 'openai/text-embedding-ada-002',
        input: texts
      })
    });

    if (!response.ok) {
      throw new Error(`Embedding API error: ${response.statusText}`);
    }

    const data: unknown = await response.json();
    const parsed = data as { data: Array<{ embedding: number[] }> };
    return parsed.data.map((item) => item.embedding);
  }

  /**
   * Search for similar replies
   */
  async searchSimilarReplies(emailText: string, limit: number = 3): Promise<ReplySuggestion[]> {
    if (!this.isInitialized) {
      throw new Error('Qdrant service not initialized');
    }

    try {
      // Generate embedding for the email
      const emailEmbedding = await this.generateEmbeddings([emailText]);
      
      // Search in Qdrant
      const response = await fetch(`${this.baseUrl}/collections/${this.collectionName}/points/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vector: emailEmbedding[0],
          limit: limit,
          with_payload: true
        })
      });

      if (!response.ok) {
        throw new Error(`Search error: ${response.statusText}`);
      }

      const data: unknown = await response.json();
      const parsed = data as { result: Array<{ payload: { text: string }; score: number }> };
      
      return parsed.result.map((point) => ({
        text: point.payload.text,
        confidence: 1 - point.score // Convert distance to confidence
      }));
    } catch (error) {
      console.error('❌ Error searching Qdrant:', error);
      return [{
        text: 'Thank you for your email. I appreciate your interest and will get back to you soon.',
        confidence: 0.5
      }];
    }
  }

  /**
   * Add a new reply template
   */
  async addReplyTemplate(text: string, category: string): Promise<void> {
    if (!this.isInitialized) {
      throw new Error('Qdrant service not initialized');
    }

    try {
      const embeddings = await this.generateEmbeddings([text]);
      const pointId = `custom_${Date.now()}`;
      
      const point: QdrantPoint = {
        id: pointId,
        vector: embeddings[0],
        payload: {
          text: text,
          category: category,
          metadata: { source: 'user_created', timestamp: new Date().toISOString() }
        }
      };

      const response = await fetch(`${this.baseUrl}/collections/${this.collectionName}/points`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          points: [point]
        })
      });

      if (!response.ok) {
        throw new Error(`Failed to add template: ${response.statusText}`);
      }

      console.log('✅ Reply template added to Qdrant');
    } catch (error) {
      console.error('❌ Error adding reply template:', error);
      throw error;
    }
  }

  /**
   * Get service health status
   */
  async getHealth(): Promise<{ available: boolean; collection: boolean }> {
    try {
      const healthResponse = await fetch(`${this.baseUrl}/health`);
      const collectionResponse = await fetch(`${this.baseUrl}/collections/${this.collectionName}`);
      
      return {
        available: healthResponse.ok,
        collection: collectionResponse.ok
      };
    } catch (error) {
      return {
        available: false,
        collection: false
      };
    }
  }
}

export const qdrantService = new QdrantService();
