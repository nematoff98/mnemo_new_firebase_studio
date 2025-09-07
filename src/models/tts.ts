import { TextToSpeechClient } from '@google-cloud/text-to-speech';

if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    console.warn('GOOGLE_APPLICATION_CREDENTIALS environment variable is not set. TTS endpoint will be disabled.');
}

const ttsClient = process.env.GOOGLE_APPLICATION_CREDENTIALS ? new TextToSpeechClient() : null;

// Simple in-memory rate limiter
const userRequests = new Map<string, { count: number, timestamp: number }>();
const ipRequests = new Map<string, { count: number, timestamp: number }>();
const RATE_LIMIT = 10; // 10 requests
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute

const rateLimiter = (id: string, store: Map<string, { count: number, timestamp: number }>) => {
    const now = Date.now();
    const data = store.get(id);

    if (data && now - data.timestamp < RATE_LIMIT_WINDOW) {
        if (data.count >= RATE_LIMIT) {
            return false; // Rate limit exceeded
        }
        data.count++;
        data.timestamp = now;
    } else {
        store.set(id, { count: 1, timestamp: now });
    }
    return true; // Request allowed
};

export const synthesizeText = async (userId: string, ip: string, text: string, lang: string) => {
    if (!ttsClient) {
        throw new Error('Text-to-Speech service is not configured. Please set the GOOGLE_APPLICATION_CREDENTIALS environment variable.');
    }

    if (!rateLimiter(userId, userRequests) || !rateLimiter(ip, ipRequests)) {
        throw new Error('Rate limit exceeded. Please try again in a minute.');
    }

    if (!text || !lang) {
        throw new Error('Text and lang are required.');
    }

    const request = {
        input: { text },
        voice: { languageCode: lang, ssmlGender: 'NEUTRAL' as const },
        audioConfig: { audioEncoding: 'MP3' as const },
    };

    const [response] = await ttsClient.synthesizeSpeech(request);
    return response.audioContent;
};