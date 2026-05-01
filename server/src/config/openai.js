import OpenAI from 'openai';

let openaiClient = null;

export const getOpenAIClient = () => {
  if (!process.env.OPENAI_API_KEY) {
    return null; // Graceful degradation — use regex-only mode
  }
  if (!openaiClient) {
    openaiClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return openaiClient;
};
