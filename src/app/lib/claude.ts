import Anthropic from '@anthropic-ai/sdk';

// Initialize Claude client
// API key should be stored in environment variable
const apiKey = import.meta.env.VITE_ANTHROPIC_API_KEY || '';

export const claude = new Anthropic({
  apiKey,
  dangerouslyAllowBrowser: true, // Only for development - use a backend proxy in production
});

export const CLAUDE_MODEL = 'claude-opus-4-6';
