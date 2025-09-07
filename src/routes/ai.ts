import { Router, Response, NextFunction } from 'express';
import { body } from 'express-validator';
import { protect } from '../utils/auth';
import { AuthenticatedRequest } from '../types/express';
import { generateAiFeatures } from '../models/ai';
import { handleValidationErrors } from '../utils/errors';

const router = Router();

// This route is protected and requires an authenticated user
router.post(
    '/generate',
    protect,
    [
        body('foreignWord', 'Foreign word is required').trim().notEmpty(),
        body('translation', 'Translation is required').trim().notEmpty(),
        body('learnLang', 'Learning language is required').trim().notEmpty(),
    ],
    handleValidationErrors,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const userId = String(req.user!.id);
            const { foreignWord, translation, learnLang } = req.body;

            const result = await generateAiFeatures(userId, foreignWord, translation, learnLang);

            res.json(result);
        } catch (error: any) {
            // Handle the user-based rate limit error from the model
            if (error.message && error.message.includes('Rate limit exceeded')) {
                return res.status(429).json({ 
                    error: {
                        code: 429,
                        message: 'Rate limit exceeded. Please try again in a minute.' 
                    }
                });
            }
            next(error);
        }
    }
);

export default router;
