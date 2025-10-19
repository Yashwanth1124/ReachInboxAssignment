/**
 * Exponential backoff utility for retrying failed operations
 */

export interface BackoffOptions {
  maxRetries?: number;
  baseDelay?: number;
  maxDelay?: number;
  jitter?: boolean;
}

export class ExponentialBackoff {
  private maxRetries: number;
  private baseDelay: number;
  private maxDelay: number;
  private jitter: boolean;

  constructor(options: BackoffOptions = {}) {
    this.maxRetries = options.maxRetries || 3;
    this.baseDelay = options.baseDelay || 1000; // 1 second
    this.maxDelay = options.maxDelay || 30000; // 30 seconds
    this.jitter = options.jitter !== false; // default true
  }

  /**
   * Execute a function with exponential backoff retry logic
   */
  async execute<T>(
    operation: () => Promise<T>,
    context: string = 'operation'
  ): Promise<T> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        
        if (attempt === this.maxRetries) {
          console.error(`❌ ${context} failed after ${this.maxRetries + 1} attempts:`, lastError.message);
          throw lastError;
        }

        const delay = this.calculateDelay(attempt);
        console.warn(`⚠️ ${context} failed (attempt ${attempt + 1}/${this.maxRetries + 1}), retrying in ${delay}ms:`, lastError.message);
        
        await this.sleep(delay);
      }
    }

    throw lastError || new Error('Unknown error');
  }

  /**
   * Calculate delay for the given attempt number
   */
  private calculateDelay(attempt: number): number {
    let delay = this.baseDelay * Math.pow(2, attempt);
    
    // Apply jitter to prevent thundering herd
    if (this.jitter) {
      delay = delay * (0.5 + Math.random() * 0.5);
    }
    
    // Cap at max delay
    return Math.min(delay, this.maxDelay);
  }

  /**
   * Sleep for the specified number of milliseconds
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * Default backoff instances for different use cases
 */
export const aiBackoff = new ExponentialBackoff({
  maxRetries: 3,
  baseDelay: 1000,
  maxDelay: 10000,
  jitter: true
});

export const webhookBackoff = new ExponentialBackoff({
  maxRetries: 2,
  baseDelay: 2000,
  maxDelay: 15000,
  jitter: true
});

export const imapBackoff = new ExponentialBackoff({
  maxRetries: 5,
  baseDelay: 5000,
  maxDelay: 60000,
  jitter: true
});
