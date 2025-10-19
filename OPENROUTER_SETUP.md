# OpenRouter Setup Guide

## 1. Get OpenRouter API Key

1. Go to [OpenRouter.ai](https://openrouter.ai/)
2. Sign up for an account
3. Go to your dashboard and create an API key
4. Copy the API key

## 2. Set Environment Variables

Create a `.env` file in your project root with:

```env
OPENROUTER_API_KEY=your_openrouter_api_key_here
```

Or set it in your system environment variables.

## 3. Available Models

OpenRouter provides access to many models including:
- `meta-llama/llama-3.1-8b-instruct:free` (Free tier)
- `meta-llama/llama-3.1-70b-instruct` (Paid)
- `anthropic/claude-3-haiku` (Paid)
- `openai/gpt-4o-mini` (Paid)

## 4. Test the Integration

Run the test script to verify everything works:

```bash
node test-openrouter.js
```

## 5. Features

With OpenRouter configured, you'll get:
- ✅ AI-powered email categorization
- ✅ Smart reply suggestions using RAG
- ✅ Multiple alternative reply options
- ✅ Context-aware responses
- ✅ Free tier models available

## 6. Troubleshooting

If you see "OpenAI client not initialized":
- Check that `OPENROUTER_API_KEY` is set correctly
- Verify the API key is valid
- Check your OpenRouter account has credits

## 7. Model Selection

The system automatically selects the best model for each task:
- **Reply Generation**: `meta-llama/llama-3.1-8b-instruct:free`
- **Email Categorization**: `meta-llama/llama-3.1-8b-instruct:free`
- **Embeddings**: `text-embedding-ada-002` (OpenAI)
