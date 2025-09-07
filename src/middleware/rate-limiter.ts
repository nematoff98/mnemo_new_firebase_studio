import rateLimit from 'express-rate-limit';

export const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // Limit each IP to 100 requests per windowMs
    standardHeaders: true,
    legacyHeaders: false,
});

export const aiLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 5, // Limit each IP to 5 requests per minute
    message: {
        error: {
            code: 429,
            message: 'Too many requests from this IP for AI features, please try again after a minute',
        },
    },
    standardHeaders: true,
    legacyHeaders: false,
});

export const ttsLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 10, // Limit each IP to 10 requests per minute
    message: {
        error: {
            code: 429,
            message: 'Too many requests from this IP for TTS features, please try again after a minute',
        },
    },
    standardHeaders: true,
    legacyHeaders: false,
});