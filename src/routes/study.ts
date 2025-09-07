import { Router, Response, NextFunction } from 'express';
import { body } from 'express-validator';
import { protect } from '../utils/auth';
import { AuthenticatedRequest } from '../types/express';
import { updateWordCounters } from '../models/word';
import { handleValidationErrors } from '../utils/errors';

const router = Router();

// All routes in this file are protected
router.use(protect);

// POST /review - Update the review counters for a single word
router.post(
    '/review',
    [
        body('wordId', 'A valid word ID is required').isUUID(),
        body('correct', "The 'correct' field must be a boolean").isBoolean(),
    ],
    handleValidationErrors,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const userId = String(req.user!.id);
            const { wordId, correct } = req.body;

            // The updateWordCounters function now handles user scoping internally.
            // This prevents a user from updating a word that does not belong to them.
            const updatedWord = await updateWordCounters(wordId, userId, correct);

            if (!updatedWord) {
                return res.status(404).json({ 
                    error: { 
                        code: 404, 
                        message: 'Word not found or unauthorized' 
                    } 
                });
            }

            res.json(updatedWord);
        } catch (error) {
            next(error);
        }
    }
);

export default router;
