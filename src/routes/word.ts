import { Router, Response, NextFunction } from 'express';
import { body, param, query } from 'express-validator';
import { protect } from '../utils/auth';
import { AuthenticatedRequest } from '../types/express';
import { createWord, findWordById, updateWord, deleteWord, getWordsByFolder } from '../models/word';
import { findFolderById } from '../models/folder';
import { handleValidationErrors } from '../utils/errors';

const router = Router();

// All routes in this file are protected
router.use(protect);

// Middleware for validating word body fields
const validateWordBody = [
    body('foreignWord', 'Foreign word must be between 1 and 100 characters').trim().isLength({ min: 1, max: 100 }),
    body('translation', 'Translation must be between 1 and 100 characters').trim().isLength({ min: 1, max: 100 }),
    body('phonetic', 'Phonetic must be less than 100 characters').optional({ nullable: true }).trim().isLength({ max: 100 }),
    body('imageNote', 'Image note must be less than 255 characters').optional({ nullable: true }).trim().isLength({ max: 255 }),
];

// GET /:folderId - Get words for a specific folder
router.get(
    '/:folderId',
    [
        param('folderId', 'A valid folder ID is required').isUUID(),
        query('search').optional().isString(),
        query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
        query('cursor').optional().isUUID(), // Assuming cursor is the word ID
    ],
    handleValidationErrors,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const userId = String(req.user!.id);
            const { folderId } = req.params;
            
            // Explicitly handle query parameter types for type safety
            const search = req.query.search as string | undefined;
            const cursor = req.query.cursor as string | undefined;
            // The validator's .toInt() sanitizes this to a number. We cast through `unknown`
            // to inform TypeScript of the type we know it will be at runtime.
            const limit = req.query.limit as unknown as number | undefined;

            // Verify user has access to the folder
            const folder = await findFolderById(folderId, userId);
            if (!folder) {
                return res.status(404).json({ error: { code: 404, message: 'Folder not found or unauthorized' } });
            }

            const result = await getWordsByFolder(folderId, userId, {
                search,
                limit,
                cursor,
            });

            res.json(result);
        } catch (error) {
            next(error);
        }
    }
);

// POST / - Create a new word
router.post(
    '/',
    [
        body('folderId', 'A valid folder ID is required').isUUID(),
        ...validateWordBody
    ],
    handleValidationErrors,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const userId = String(req.user!.id);
            const { folderId, foreignWord, translation, phonetic, imageNote } = req.body;

            // Verify user has access to the folder
            const folder = await findFolderById(folderId, userId);
            if (!folder) {
                return res.status(404).json({ error: { code: 404, message: 'Folder not found or unauthorized' } });
            }

            const newWord = await createWord({ userId, folderId, foreignWord, translation, phonetic, imageNote });

            res.status(201).json(newWord);
        } catch (error) {
            next(error);
        }
    }
);

// PATCH /:id - Update an existing word
router.patch(
    '/:id',
    [
        param('id', 'A valid word ID is required').isUUID(),
        ...validateWordBody.map(validationChain => validationChain.optional()), // All fields are optional on update
    ],
    handleValidationErrors,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const userId = String(req.user!.id);
            const { id } = req.params;
            const { ...updates } = req.body;

            // The updateWord model function now handles user scoping
            const updatedWord = await updateWord(id, userId, updates);

            if (!updatedWord) {
                return res.status(404).json({ error: { code: 404, message: 'Word not found or unauthorized' } });
            }

            res.json(updatedWord);
        } catch (error) {
            next(error);
        }
    }
);

// DELETE /:id - Delete a word
router.delete(
    '/:id',
    [param('id', 'A valid word ID is required').isUUID()],
    handleValidationErrors,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const userId = String(req.user!.id);
            const { id } = req.params;

            // The deleteWord model function now handles user scoping and transactions
            const success = await deleteWord(id, userId);

            if (!success) {
                return res.status(404).json({ error: { code: 404, message: 'Word not found or unauthorized' } });
            }

            res.status(204).send();
        } catch (error) {
            next(error);
        }
    }
);

export default router;
