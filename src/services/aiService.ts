import dotenv from 'dotenv';
dotenv.config(); // 🔥 FIX #1: LOADS .env!
import { ChromaClient } from 'chromadb';
import { EmailLabel, AIResponse, ReplySuggestion } from '../types/email';
import { aiBackoff } from '../utils/backoff';

// OpenRouter configuration only
const openrouterApiKey = process.env.OPENROUTER_API_KEY || '';

// ADD THIS TO TOP (Training Data)
const TRAINING_DATA = [
  {
    trigger: "interview|technical|final round|shortlisted|schedule",
    reply: "Thank you for shortlisting my profile! I'm available for the {TYPE} interview. Book a slot here: https://cal.com/knr73374"
  },
  {
    trigger: "job offer|position|role|hiring",
    reply: "Thank you for the opportunity! I'm excited about this {ROLE} position. Please book our call: https://cal.com/knr73374"
  }
];

// Use only OpenRouter
const useOpenRouter = !!openrouterApiKey;

// Helper to call OpenRouter
let rateLimitResetAtMs = 0; // epoch ms when next request is allowed
function isRateLimited(): boolean { return Date.now() < rateLimitResetAtMs; }
async function openRouterChat(messages: { role: 'system'|'user'|'assistant'; content: string }[], options?: { model?: string; max_tokens?: number; temperature?: number }): Promise<string> {
  if (!openrouterApiKey) throw new Error('OpenRouter API key not configured');
  if (isRateLimited()) throw new Error('OpenRouter temporarily rate-limited');
  const model = options?.model || 'mistralai/mistral-7b-instruct:free';
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${openrouterApiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'http://localhost:3001',
      'X-Title': 'ReachInbox Email Onebox'
    },
    body: JSON.stringify({
      model,
      messages,
      max_tokens: options?.max_tokens ?? 200,
      temperature: options?.temperature ?? 0.7
    })
  });
  if (!response.ok) {
    if (response.status === 429) {
      const retryAt = response.headers.get('X-RateLimit-Reset');
      const parsed = retryAt ? parseInt(retryAt, 10) : 0;
      rateLimitResetAtMs = parsed && parsed > Date.now() ? parsed : Date.now() + 30_000;
    }
    const errText = await response.text();
    throw new Error(`OpenRouter chat error: ${response.status} ${errText}`);
  }
  const data: any = await response.json();
  return (data.choices?.[0]?.message?.content || '').trim();
}

async function openRouterEmbeddings(texts: string[], model: string): Promise<number[][]> {
  if (!openrouterApiKey) throw new Error('OpenRouter API key not configured');
  if (isRateLimited()) throw new Error('OpenRouter temporarily rate-limited');
  const response = await fetch('https://openrouter.ai/api/v1/embeddings', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${openrouterApiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'http://localhost:3001',
      'X-Title': 'ReachInbox Email Onebox'
    },
    body: JSON.stringify({ model, input: texts })
  });
  if (!response.ok) {
    if (response.status === 429) {
      const retryAt = response.headers.get('X-RateLimit-Reset');
      const parsed = retryAt ? parseInt(retryAt, 10) : 0;
      rateLimitResetAtMs = parsed && parsed > Date.now() ? parsed : Date.now() + 30_000;
    }
    const errText = await response.text();
    throw new Error(`OpenRouter embeddings error: ${response.status} ${errText}`);
  }
  const data: any = await response.json();
  return data.data.map((d: any) => d.embedding);
}

// Log which service is being used
console.log('🔍 AI Service Debug Info:');
console.log('OPENROUTER_API_KEY available:', !!openrouterApiKey);
console.log('OPENROUTER_API_KEY length:', openrouterApiKey?.length || 0);
console.log('OPENROUTER_API_KEY first 10 chars:', openrouterApiKey?.substring(0, 10) + '...');
console.log('useOpenRouter flag:', useOpenRouter);
if (openrouterApiKey) {
  console.log('🤖 AI Service initialized: OpenRouter');
} else {
  console.warn('⚠️ No OpenRouter API key found. Set OPENROUTER_API_KEY in .env');
}

/**
 * Get the correct model name for OpenRouter
 */
function getModelName(baseModel: string): string {
  // Use free Mistral model from OpenRouter
  return 'mistralai/mistral-7b-instruct:free';
}

/**
 * Get the correct embedding model for OpenRouter
 */
function getEmbeddingModel(): string {
  // Use OpenRouter alias for ada embeddings
  return 'openai/text-embedding-ada-002';
}

// Use embedded ChromaDB instead of server
const chroma = new ChromaClient({ path: "http://localhost:8000" });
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
    if (count === 0 || count < 5) {  // 🔥 RESEED IF BROKEN!
      console.log('🔥 RESEEDING ChromaDB (quota fixed)...');
      // Only seed if OpenRouter API key is available
      if (openrouterApiKey) {
        await seedTrainingData();
      } else {
        console.warn('⚠️ OpenRouter not available, skipping training data seeding');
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
 * Generate embeddings using OpenRouter
 */
async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  try {
    const embeddingModel = getEmbeddingModel();
    console.log(`🔗 Generating embeddings with model: ${embeddingModel}`);
    const vectors = await openRouterEmbeddings(texts, embeddingModel);
    console.log(`✅ Generated ${vectors.length} embeddings`);
    return vectors;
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
    if (!openrouterApiKey) {
      console.warn('⚠️ OpenRouter not available for simple reply generation');
      return 'Thank you for your email. I appreciate your interest and will get back to you soon.';
    }

    console.log('🤖 Generating simple reply with OpenRouter...');
    const prompt = `Generate a professional, helpful reply to this email. Analyze the email content and generate a contextual response. Keep it concise (2-3 sentences max).

Email:
${emailContent}

Generate a reply that:
- Acknowledges the sender's message
- Addresses any questions or requests mentioned
- Maintains a professional tone
- Is specific to the email content

Reply:`;

    console.log('📝 Sending request to OpenRouter...');
    const reply = await openRouterChat([
      { role: 'system', content: 'You are a professional assistant. Generate helpful, contextual replies to emails. Always analyze the email content and respond appropriately.' },
      { role: 'user', content: prompt }
    ], { model: getModelName('gpt-3.5-turbo'), max_tokens: 150, temperature: 0.7 });
    console.log('✅ Generated reply:', reply);
    return reply;
  } catch (error) {
    console.error('❌ Error generating simple reply:', error);
    console.error('❌ Error details:', error);
    return 'Thank you for your email. I appreciate your interest and will get back to you soon.';
  }
}


/**
 * Categorize email using OpenRouter
 */
async function categorizeWithOpenRouter(emailBody: string, subject?: string): Promise<AIResponse> {
  try {
    if (!openrouterApiKey) {
      throw new Error('OpenRouter not configured');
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

    const labelText = await openRouterChat([
      { role: 'system', content: 'You are an email categorization expert. Always respond with exactly one category name.' },
      { role: 'user', content: prompt }
    ], { model: getModelName('gpt-3.5-turbo'), max_tokens: 10, temperature: 0.1 });
    const label = labelText as EmailLabel;
    
    // Validate label
    const validLabels: EmailLabel[] = ['Interested', 'Meeting Booked', 'Not Interested', 'Spam', 'Out of Office'];
    const normalizedLabel = validLabels.includes(label) ? label : 'Not Interested';

    console.log(`🤖 OpenRouter categorized email as: ${normalizedLabel}`);

    return {
      label: normalizedLabel,
      confidence: 0.85
    };
  } catch (error) {
    console.error('❌ Error categorizing with OpenRouter:', error);
    throw error;
  }
}

/**
 * Categorize email using OpenRouter with exponential backoff
 */
export async function categorizeEmail(emailBody: string, subject?: string): Promise<AIResponse> {
  console.log('🤖 SYNC AI DISABLED - INSTANT!');
  return { label: 'Not Interested', confidence: 0.0 }; // 🔥 NO RATE LIMIT!
}

// ========================================
// 🎯 SIMPLE "SUGGEST REPLY" - ONE CLICK = ONE REPLY
// ========================================
// REPLACE suggestReplies FUNCTION:
// 🔥 AI MODEL REPLIES BASED ON CONTENT!
export async function suggestReplies(emailBody: string, subject?: string): Promise<ReplySuggestion[]> {
  console.log('💡 AI analyzing email content:', subject);
  
  if (!openrouterApiKey) {
    return [{ text: 'Thank you for your email!', confidence: 80 }];
  }

  const emailContent = `Subject: ${subject || 'No Subject'}\n\nBody: ${emailBody}`;

  // 🔥 SEND FULL EMAIL TO OPENROUTER!
  const prompt = `Analyze this email and generate 1 SMART reply (2-3 sentences):

RULES:
1. If JOB/OFFER/INTERVIEW: "Thank you! Book: https://cal.com/knr73374"
2. If PROMO/EVENT/SPAM: "Thanks, I'll check it out!"
3. If QUESTION: Answer + "Let's discuss: https://cal.com/knr73374"
4. Always professional, concise, helpful

EMAIL:
${emailContent}

SMART Reply:`;

  console.log('📤 Sending to OpenRouter AI...');
  
  const replyText = await openRouterChat([
    { 
      role: 'system', 
      content: 'You are a smart email assistant. Analyze email content and reply appropriately.' 
    },
    { 
      role: 'user', 
      content: prompt 
    }
  ], { 
    model: 'mistralai/mistral-7b-instruct:free',
    max_tokens: 100, 
    temperature: 0.3 
  });

  console.log('✅ AI Reply:', replyText);
  return [{
    text: replyText || 'Thank you for your email!',
    confidence: 90
  }];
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
  llm: boolean;
  chromadb: boolean;
  embeddings: boolean;
  service: string;
  model: string;
}> {
  const health = {
    llm: false,
    chromadb: false,
    embeddings: false,
    service: 'OpenRouter',
    model: getModelName('gpt-3.5-turbo')
  };

  try {
    // Test OpenRouter by a tiny embeddings call
    if (openrouterApiKey) {
      await openRouterEmbeddings(['hi'], getEmbeddingModel());
      health.llm = true;
    }
  } catch (error) {
    console.warn('OpenRouter health check failed:', error);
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
    if (openrouterApiKey) {
      await generateEmbeddings(['test']);
      health.embeddings = true;
    }
  } catch (error) {
    console.warn('Embeddings health check failed:', error);
  }

  return health;
}