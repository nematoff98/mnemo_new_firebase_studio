import { Router, Response, NextFunction } from 'express';
import { query, body } from 'express-validator';
import { protect } from '../utils/auth';
import { AuthenticatedRequest } from '../types/express';
import { generateQuiz, saveQuizSession } from '../models/quiz';
import { updateWordCounters, verifyWordsOwnership } from '../models/word';
import { handleValidationErrors } from '../utils/errors';

const router = Router();

router.use(protect);

// GET /start - Start a new quiz session
router.get(
    '/start',
    [
        query('folderId', 'A valid folder ID is required').optional().isUUID(),
        query('mode', 'Mode must be one of [w2t, t2w]').optional().isIn(['w2t', 't2w']),
        query('count', 'Count must be a number between 1 and 100').optional().isInt({ min: 1, max: 100 }).toInt(),
    ],
    handleValidationErrors,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const userId = String(req.user!.id);
            const { folderId, mode, count } = req.query as any;

            // The generateQuiz model function now handles user scoping and folder validation
            const quiz = await generateQuiz(userId, { folderId, mode, count });

            if (quiz.questions.length === 0) {
                return res.status(400).json({ 
                    error: { 
                        code: 400, 
                        message: 'Not enough words to generate a quiz. Add at least two words to the folder.' 
                    } 
                });
            }

            res.json(quiz);
        } catch (error) {
            next(error);
        }
    }
);

// POST /finish - Save the results of a quiz session
router.post(
    '/finish',
    [
        body('folderId', 'A valid folder ID is required').optional({ nullable: true }).isUUID(),
        body('mode', 'Mode must be one of [w2t, t2w]').isIn(['w2t', 't2w']),
        body('total', 'Total must be a non-negative integer').isInt({ min: 0 }),
        body('correct', 'Correct must be a non-negative integer').isInt({ min: 0 }),
        body('results', 'Results must be an array of { wordId: string, correct: boolean }').isArray(),
        body('results.*.wordId', 'Each result must have a valid word ID').isUUID(),
        body('results.*.correct', 'Each result must indicate if it was correct').isBoolean(),
    ],
    handleValidationErrors,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const userId = String(req.user!.id);
            const { folderId, mode, total, correct, results } = req.body;

            const wordIds = results.map((r: { wordId: string }) => r.wordId);

            // Security check: Ensure the user owns all the words submitted in the results
            const areWordsOwned = await verifyWordsOwnership(userId, wordIds);
            if (!areWordsOwned) {
                return res.status(403).json({ 
                    error: { 
                        code: 403, 
                        message: 'Forbidden: You can only submit results for your own words.' 
                    } 
                });
            }

            // Atomically update counters for all words in the session
            // This is crucial for data integrity
            await Promise.all(
                results.map((result: { wordId: string, correct: boolean }) => 
                    updateWordCounters(result.wordId, userId, result.correct)
                )
            );
            
            // Save the quiz session summary
            const session = await saveQuizSession({ userId, folderId, mode, total, correct });

            res.status(201).json(session);
        } catch (error) {
            next(error);
        }
    }
);

export default router;
