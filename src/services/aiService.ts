import OpenAI from 'openai';
import { ChromaClient } from 'chromadb';
import { EmailLabel, AIResponse, ReplySuggestion } from '../types/email';
import { aiBackoff } from '../utils/backoff';

// Provider configuration
const openrouterApiKey = process.env.OPENROUTER_API_KEY;
const openaiApiKey = process.env.OPENAI_API_KEY;
const geminiApiKey = process.env.GEMINI_API_KEY;

// Determine which service to use (priority: Gemini > OpenRouter > OpenAI)
const useGemini = !!geminiApiKey;
const useOpenRouter = !useGemini && !!openrouterApiKey;
const apiKey = openrouterApiKey || openaiApiKey;

const openai = apiKey ? new OpenAI({
  apiKey: apiKey,
  baseURL: useOpenRouter ? "https://openrouter.ai/api/v1" : undefined,
  defaultHeaders: useOpenRouter ? {
    "HTTP-Referer": "http://localhost:3001",
    "X-Title": "ReachInbox Email Onebox",
  } : undefined,
}) : null;

// Log which service is being used
if (useGemini) {
  console.log('🤖 AI Service initialized: Gemini');
} else if (openai) {
  console.log(`🤖 AI Service initialized: ${useOpenRouter ? 'OpenRouter' : 'OpenAI Direct'}`);
} else {
  console.warn('⚠️ No AI API key found. Set GEMINI_API_KEY, OPENROUTER_API_KEY, or OPENAI_API_KEY in .env');
}

/**
 * Get the correct model name based on the service being used
 */
function getModelName(baseModel: string): string {
  if (useOpenRouter) {
    // OpenRouter requires model prefixes
    return `openai/${baseModel}`;
  } else {
    // Direct OpenAI API uses model names as-is
    return baseModel;
  }
}

/**
 * Get the correct embedding model based on the service being used
 */
function getEmbeddingModel(): string {
  if (useOpenRouter) {
    // OpenRouter uses the same embedding model with prefix
    return 'openai/text-embedding-ada-002';
  } else {
    // Direct OpenAI API uses model names as-is
    return 'text-embedding-ada-002';
  }
}

// Use embedded ChromaDB instead of server
const chroma = new ChromaClient();
let replyCollection: any = null;

/**
 * Initialize ChromaDB collection for reply suggestions
 */
export async function initializeChromaDB(): Promise<void> {
  try {
    replyCollection = await chroma.getOrCreateCollection({
      name: 'reply_context',
      metadata: { description: 'Context for AI reply suggestions' }
    });

    // Check if collection is empty and seed with training data
    const count = await replyCollection.count();
    if (count === 0) {
      console.log('Seeding ChromaDB with training data...');
      // Only seed if OpenAI client is available
      if (openai) {
        await seedTrainingData();
      } else {
        console.warn('⚠️ OpenAI client not available, skipping training data seeding');
      }
    }

    console.log('✅ ChromaDB initialized successfully');
  } catch (error) {
    console.error('❌ Error initializing ChromaDB:', error);
    console.warn('⚠️ ChromaDB not available, using mock service');
    console.warn('💡 To use real ChromaDB: Install and start ChromaDB server');
    
    // Set replyCollection to null to indicate mock mode
    replyCollection = null;
  }
}

/**
 * Seed ChromaDB with training data for reply suggestions
 */
async function seedTrainingData(): Promise<void> {
  const trainingData = [
    {
      id: '1',
      text: 'Product: Job application. Goal: Share meeting link https://cal.com/example when lead is interested in technical interview.',
      context: 'job_application'
    },
    {
      id: '2', 
      text: 'Product: SaaS demo. Goal: Schedule product demonstration when prospect shows interest in our solution.',
      context: 'saas_demo'
    },
    {
      id: '3',
      text: 'Product: Consulting services. Goal: Book discovery call when client expresses need for business consulting.',
      context: 'consulting'
    },
    {
      id: '4',
      text: 'Product: Marketing agency. Goal: Schedule strategy session when business owner shows interest in marketing services.',
      context: 'marketing'
    },
    {
      id: '5',
      text: 'Product: E-commerce platform. Goal: Arrange technical consultation when merchant wants to migrate their store.',
      context: 'ecommerce'
    }
  ];

  try {
    // Generate embeddings for training data
    const embeddings = await generateEmbeddings(trainingData.map(d => d.text));
    
    await replyCollection.add({
      ids: trainingData.map(d => d.id),
      documents: trainingData.map(d => d.text),
      embeddings: embeddings,
      metadatas: trainingData.map(d => ({ context: d.context }))
    });

    console.log(`✅ Seeded ${trainingData.length} training examples`);
  } catch (error) {
    console.error('❌ Error seeding training data:', error);
    throw error;
  }
}

/**
 * Generate embeddings using OpenAI
 */
async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  try {
    if (!openai) {
      throw new Error('OpenAI client not initialized');
    }

    const embeddingModel = getEmbeddingModel();
    console.log(`🔗 Generating embeddings with model: ${embeddingModel}`);
    
    const response = await openai.embeddings.create({
      model: embeddingModel,
      input: texts
    });

    console.log(`✅ Generated ${response.data.length} embeddings`);
    return response.data.map(item => item.embedding);
  } catch (error) {
    console.error('❌ Error generating embeddings:', error);
    throw error;
  }
}

/**
 * Generate simple reply without RAG (fallback when ChromaDB is not available)
 */
async function generateSimpleReply(emailContent: string): Promise<string> {
  try {
    if (!openai) {
      console.warn('⚠️ OpenAI client not available for simple reply generation');
      return 'Thank you for your email. I appreciate your interest and will get back to you soon.';
    }

    console.log('🤖 Generating simple reply with OpenAI...');
    const prompt = `Generate a professional, helpful reply to this email. Keep it concise (2-3 sentences max).

Email:
${emailContent}

Reply:`;

    console.log('📝 Sending request to OpenAI...');
    const response = await openai.chat.completions.create({
      model: getModelName('gpt-3.5-turbo'),
      messages: [
        {
          role: 'system',
          content: 'You are a professional assistant. Generate helpful, concise replies to emails.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      max_tokens: 100,
      temperature: 0.7
    });

    const reply = response.choices[0].message.content?.trim() || 'Thank you for your email.';
    console.log('✅ Generated reply:', reply);
    return reply;
  } catch (error) {
    console.error('❌ Error generating simple reply:', error);
    console.error('❌ Error details:', error);
    return 'Thank you for your email. I appreciate your interest and will get back to you soon.';
  }
}

/**
 * Categorize email using Gemini with JSON mode
 */
async function categorizeWithGemini(emailBody: string, subject?: string): Promise<AIResponse> {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('Gemini API key not configured');
    }

    const truncatedBody = emailBody.substring(0, 1000);
    const emailContent = `Subject: ${subject || 'No Subject'}\n\nBody: ${truncatedBody}`;

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: `Categorize this email into exactly ONE category from the following options:
- Interested: Shows genuine interest, asks questions, requests more information
- Meeting Booked: Confirms meeting, provides availability, schedules appointment
- Not Interested: Declines offer, says no thank you, not interested
- Spam: Promotional content, irrelevant messages, suspicious content
- Out of Office: Auto-replies, vacation messages, unavailable notifications

Email:
${emailContent}

Respond with a JSON object containing only the category name.`
          }]
        }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: {
            type: "object",
            properties: {
              category: {
                type: "string",
                enum: ["Interested", "Meeting Booked", "Not Interested", "Spam", "Out of Office"]
              }
            },
            required: ["category"]
          }
        }
      })
    });

    if (!response.ok) {
      throw new Error(`Gemini API error: ${response.status}`);
    }

    const data = await response.json() as any;
    const category = data.candidates?.[0]?.content?.parts?.[0]?.text;
    
    if (!category) {
      throw new Error('Invalid response from Gemini API');
    }

    const parsed = JSON.parse(category);
    const label = parsed.category as EmailLabel;
    
    // Validate label
    const validLabels: EmailLabel[] = ['Interested', 'Meeting Booked', 'Not Interested', 'Spam', 'Out of Office'];
    const normalizedLabel = validLabels.includes(label) ? label : 'Not Interested';

    console.log(`🤖 Gemini categorized email as: ${normalizedLabel}`);

    return {
      label: normalizedLabel,
      confidence: 0.9
    };
  } catch (error) {
    console.error('❌ Error categorizing with Gemini:', error);
    throw error;
  }
}

/**
 * Categorize email using OpenAI/OpenRouter
 */
async function categorizeWithOpenAI(emailBody: string, subject?: string): Promise<AIResponse> {
  try {
    if (!openai) {
      throw new Error('OpenAI client not initialized');
    }

    // Truncate email body to save tokens
    const truncatedBody = emailBody.substring(0, 1000);
    const emailContent = `Subject: ${subject || 'No Subject'}\n\nBody: ${truncatedBody}`;

    const prompt = `Categorize this email into exactly ONE category from the following options:
- Interested: Shows genuine interest, asks questions, requests more information
- Meeting Booked: Confirms meeting, provides availability, schedules appointment
- Not Interested: Declines offer, says no thank you, not interested
- Spam: Promotional content, irrelevant messages, suspicious content
- Out of Office: Auto-replies, vacation messages, unavailable notifications

Respond with ONLY the category name. No explanations.

Email:
${emailContent}`;

    const response = await openai.chat.completions.create({
      model: getModelName('gpt-3.5-turbo'),
      messages: [
        {
          role: 'system',
          content: 'You are an email categorization expert. Always respond with exactly one category name.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      max_tokens: 10,
      temperature: 0.1
    });

    const label = response.choices[0].message.content?.trim() as EmailLabel;
    
    // Validate label
    const validLabels: EmailLabel[] = ['Interested', 'Meeting Booked', 'Not Interested', 'Spam', 'Out of Office'];
    const normalizedLabel = validLabels.includes(label) ? label : 'Not Interested';

    console.log(`🤖 OpenAI categorized email as: ${normalizedLabel}`);

    return {
      label: normalizedLabel,
      confidence: 0.85
    };
  } catch (error) {
    console.error('❌ Error categorizing with OpenAI:', error);
    throw error;
  }
}

/**
 * Categorize email using the configured provider with exponential backoff
 */
export async function categorizeEmail(emailBody: string, subject?: string): Promise<AIResponse> {
  try {
    if (useGemini) {
      return await aiBackoff.execute(
        () => categorizeWithGemini(emailBody, subject),
        'Gemini categorization'
      );
    } else if (openai || useOpenRouter) {
      return await aiBackoff.execute(
        () => categorizeWithOpenAI(emailBody, subject),
        'OpenAI categorization'
      );
    } else {
      console.warn('⚠️ No AI provider configured. Using default categorization.');
      return {
        label: 'Not Interested',
        confidence: 0.0
      };
    }
  } catch (error) {
    console.error('❌ Error categorizing email after retries:', error);
    // Return default category on error
    return {
      label: 'Not Interested',
      confidence: 0.0
    };
  }
}

/**
 * Generate AI-powered reply suggestions using RAG
 */
export async function suggestReplies(emailBody: string, subject?: string): Promise<ReplySuggestion[]> {
  try {
    console.log('🤖 Starting reply generation...');
    console.log('📧 Email subject:', subject);
    console.log('📧 Email body length:', emailBody.length);
    console.log('🔧 Using service:', useOpenRouter ? 'OpenRouter' : 'OpenAI Direct');
    console.log('🤖 Model:', getModelName('gpt-3.5-turbo'));
    
    if (!openai) {
      console.warn('⚠️ OpenAI client not initialized. Using default reply suggestions.');
      console.log('🔍 API Key available:', !!process.env.OPENROUTER_API_KEY || !!process.env.OPENAI_API_KEY);
      return [{
        text: 'Thank you for your email. I appreciate your interest and will get back to you soon.',
        confidence: 0.3
      }];
    }
    
    console.log('✅ OpenAI client initialized successfully');

    const emailContent = `Subject: ${subject || 'No Subject'}\n\nBody: ${emailBody}`;
    
    if (!replyCollection) {
      console.warn('⚠️ ChromaDB not available, using simple reply generation');
      // Generate simple reply without RAG
      const simpleReply = await generateSimpleReply(emailContent);
      return [{
        text: simpleReply,
        confidence: 0.6
      }];
    }
    
    // Generate embedding for the email
    const emailEmbedding = await generateEmbeddings([emailContent]);
    
    // Query ChromaDB for similar contexts
    const results = await replyCollection.query({
      queryEmbeddings: emailEmbedding,
      nResults: 2,
      include: ['documents', 'metadatas', 'distances']
    });

    if (!results.documents || results.documents.length === 0) {
      return [{
        text: 'Thank you for your email. I appreciate your interest and will get back to you soon.',
        confidence: 0.5
      }];
    }

    // Get the most relevant context
    const context = results.documents[0][0];
    const distance = results.distances[0][0];
    const confidence = Math.max(0.1, 1 - distance); // Convert distance to confidence

    // Generate reply using context
    const prompt = `Based on this context and the email received, generate a professional reply.

Context: ${context}

Email received:
${emailContent}

Generate a professional, helpful reply that addresses the email appropriately. Keep it concise (2-3 sentences max).`;

    const response = await openai.chat.completions.create({
      model: getModelName('gpt-3.5-turbo'),
      messages: [
        {
          role: 'system',
          content: 'You are a professional assistant. Generate helpful, concise replies to emails.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      max_tokens: 150,
      temperature: 0.7
    });

    const replyText = response.choices[0].message.content?.trim() || 'Thank you for your email.';

    // Generate alternative replies
    const alternativePrompts = [
      `Generate a different professional reply for this email: ${emailContent}`,
      `Create a brief, friendly response to: ${emailContent}`
    ];

    const alternativeReplies: ReplySuggestion[] = [{
      text: replyText,
      confidence: confidence
    }];

    // Generate 1-2 alternative replies
    for (let i = 0; i < Math.min(2, alternativePrompts.length); i++) {
      try {
        const altResponse = await openai.chat.completions.create({
          model: getModelName('gpt-3.5-turbo'),
          messages: [
            {
              role: 'system',
              content: 'Generate a professional email reply.'
            },
            {
              role: 'user',
              content: alternativePrompts[i]
            }
          ],
          max_tokens: 100,
          temperature: 0.8
        });

        const altReply = altResponse.choices[0].message.content?.trim();
        if (altReply && altReply !== replyText) {
          alternativeReplies.push({
            text: altReply,
            confidence: confidence * 0.8 // Slightly lower confidence for alternatives
          });
        }
      } catch (error) {
        console.warn('Failed to generate alternative reply:', error);
      }
    }

    console.log(`💡 Generated ${alternativeReplies.length} reply suggestions`);
    return alternativeReplies;

  } catch (error) {
    console.error('❌ Error generating reply suggestions:', error);
    return [{
      text: 'Thank you for your email. I appreciate your interest and will get back to you soon.',
      confidence: 0.3
    }];
  }
}

/**
 * Test AI categorization with sample emails
 */
export async function testCategorization(): Promise<void> {
  const testEmails = [
    {
      subject: 'Interested in your services',
      body: 'Hi, I saw your website and I\'m very interested in learning more about your product. Can we schedule a call?'
    },
    {
      subject: 'Meeting confirmation',
      body: 'Yes, I\'m available tomorrow at 2 PM for our scheduled meeting. Looking forward to it!'
    },
    {
      subject: 'Not interested',
      body: 'Thank you for reaching out, but we\'re not interested in your services at this time.'
    },
    {
      subject: 'Out of office',
      body: 'I am currently out of the office and will return on Monday. For urgent matters, please contact my assistant.'
    },
    {
      subject: 'Buy now! Limited time offer!',
      body: 'URGENT! Click here to claim your free gift! Don\'t miss this amazing opportunity!'
    }
  ];

  console.log('🧪 Testing AI categorization...');
  
  for (const email of testEmails) {
    const result = await categorizeEmail(email.body, email.subject);
    console.log(`📧 "${email.subject}" → ${result.label} (confidence: ${result.confidence})`);
  }
}

/**
 * Get AI service health status
 */
export async function getAIHealth(): Promise<{
  openai: boolean;
  chromadb: boolean;
  embeddings: boolean;
  service: string;
  model: string;
}> {
  const health = {
    openai: false,
    chromadb: false,
    embeddings: false,
    service: useOpenRouter ? 'OpenRouter' : 'OpenAI Direct',
    model: getModelName('gpt-3.5-turbo')
  };

  try {
    // Test OpenAI
    if (openai) {
      await openai.models.list();
      health.openai = true;
    }
  } catch (error) {
    console.warn('OpenAI health check failed:', error);
  }

  try {
    // Test ChromaDB
    if (replyCollection) {
      await replyCollection.count();
      health.chromadb = true;
    }
  } catch (error) {
    console.warn('ChromaDB health check failed:', error);
  }

  try {
    // Test embeddings
    if (openai) {
      await generateEmbeddings(['test']);
      health.embeddings = true;
    }
  } catch (error) {
    console.warn('Embeddings health check failed:', error);
  }

  return health;
}