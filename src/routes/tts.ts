import { Router, Response, NextFunction } from 'express';
import { query } from 'express-validator';
import { protect } from '../utils/auth';
import { AuthenticatedRequest } from '../types/express';
import { synthesizeText } from '../models/tts';
import { handleValidationErrors } from '../utils/errors';

const router = Router();

// This route is protected and requires an authenticated user
router.get(
    '/', 
    protect, 
    [
        query('text', 'Text to synthesize is required and must be less than 1000 characters').trim().isLength({ min: 1, max: 1000 }),
        query('lang', 'A valid language code is required').trim().notEmpty().isLength({ min: 2, max: 10 }),
    ],
    handleValidationErrors,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const userId = String(req.user!.id);
            const ip = req.ip; // Get user's IP for rate limiting
            const { text, lang } = req.query as { text: string; lang: string };

            const audioContent = await synthesizeText(userId, ip, text, lang);

            res.set('Content-Type', 'audio/mpeg');
            res.send(audioContent);
        } catch (error: any) {
            // Handle specific, known errors from the model
            if (error.message.includes('not configured')) {
                return res.status(501).json({ error: { code: 501, message: error.message } });
            }
            if (error.message.includes('Rate limit exceeded')) {
                return res.status(429).json({ error: { code: 429, message: error.message } });
            }
            // Pass other errors to the centralized handler
            next(error);
        }
    }
);

export default router;
