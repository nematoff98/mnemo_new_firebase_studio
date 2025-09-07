import 'dotenv/config';
import { GoogleGenerativeAI } from '@google/generative-ai';

if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY environment variable is not set.');
}

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// Simple in-memory rate limiter
const userRequests = new Map<string, { count: number, timestamp: number }>();
const RATE_LIMIT = 5; // 5 requests
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute

const rateLimiter = (userId: string) => {
    const now = Date.now();
    const userData = userRequests.get(userId);

    if (userData && now - userData.timestamp < RATE_LIMIT_WINDOW) {
        if (userData.count >= RATE_LIMIT) {
            return false; // Rate limit exceeded
        }
        userData.count++;
        userData.timestamp = now;
    } else {
        userRequests.set(userId, { count: 1, timestamp: now });
    }
    return true; // Request allowed
};

export const generateAiFeatures = async (userId: string, foreign: string, translation: string, learnLang: string) => {
    if (!rateLimiter(userId)) {
        throw new Error('Rate limit exceeded. Please try again in a minute.');
    }

    if (!foreign || !translation || !learnLang) {
        throw new Error('Foreign, translation, and learnLang are required.');
    }

    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-pro' });

    const prompt = `For the word '${foreign}' (which translates to '${translation}' in ${learnLang}), generate:
1. A short, simple phonetic transcription (e.g., /fə-nɛt-ɪk/).
2. A brief, memorable image note (max 10 words) to help remember the word.`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    const lines = text.split('\n');
    const phonetic = lines.find(line => line.startsWith('1.'))?.replace('1. ', '').trim() || '';
    const imageNote = lines.find(line => line.startsWith('2.'))?.replace('2. ', '').trim() || '';

    return { phonetic, imageNote };
};