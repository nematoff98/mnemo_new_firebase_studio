import { Router, Response, NextFunction } from 'express';
import { body, param } from 'express-validator';
import { protect } from '../utils/auth';
import { createFolder, getFoldersByUser, updateFolder, deleteFolder, findFolderById } from '../models/folder';
import { AuthenticatedRequest } from '../types/express';
import { getWordSequence } from '../models/word';
import { handleValidationErrors } from '../utils/errors';

const router = Router();

// All routes in this file are protected and scoped to the user
router.use(protect);

// GET / - Get all folders for the current user
router.get('/', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const userId = String(req.user!.id);
    const folders = await getFoldersByUser(userId);
    res.json(folders);
  } catch (error) {
    next(error);
  }
});

// POST / - Create a new folder
router.post(
    '/',
    [body('name', 'Folder name must be between 1 and 100 characters').trim().isLength({ min: 1, max: 100 })],
    handleValidationErrors,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const userId = String(req.user!.id);
            const { name } = req.body;
            const newFolder = await createFolder({ name, userId });
            res.status(201).json(newFolder);
        } catch (error) {
            next(error);
        }
    }
);

// GET /:id - Get a single folder by ID
router.get(
    '/:id',
    [param('id', 'A valid folder ID is required').isUUID()],
    handleValidationErrors,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const userId = String(req.user!.id);
            const { id } = req.params;
            const folder = await findFolderById(id, userId);
            if (!folder) {
                return res.status(404).json({ error: { code: 404, message: 'Folder not found or unauthorized' } });
            }
            res.json(folder);
        } catch (error) {
            next(error);
        }
    }
);

// GET /:folderId/words/sequence - Get the sequence of word IDs for a study session
router.get(
    '/:folderId/words/sequence',
    [param('folderId', 'Invalid folder ID').isUUID()],
    handleValidationErrors,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const userId = String(req.user!.id);
            const { folderId } = req.params;

            // The model function now handles the user scoping
            const sequence = await getWordSequence(folderId, userId);
            if (!sequence) {
                return res.status(404).json({ error: { code: 404, message: 'Folder not found or unauthorized' } });
            }

            res.json(sequence);
        } catch (error) {
            next(error);
        }
    }
);

// PATCH /:id - Update a folder's name
router.patch(
    '/:id',
    [
        param('id', 'Invalid folder ID').isUUID(),
        body('name', 'Folder name must be between 1 and 100 characters').trim().isLength({ min: 1, max: 100 }),
    ],
    handleValidationErrors,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const userId = String(req.user!.id);
            const { id } = req.params;
            const { name } = req.body;

            // The updateFolder model function now handles user scoping
            const updatedFolder = await updateFolder(id, userId, { name });

            if (!updatedFolder) {
                return res.status(404).json({ error: { code: 404, message: 'Folder not found or unauthorized' } });
            }

            res.json(updatedFolder);
        } catch (error) {
            next(error);
        }
    }
);

// DELETE /:id - Delete a folder and all its words
router.delete(
    '/:id',
    [param('id', 'Invalid folder ID').isUUID()],
    handleValidationErrors,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const userId = String(req.user!.id);
            const { id } = req.params;

            // The deleteFolder model function now handles user scoping
            const success = await deleteFolder(id, userId);

            if (!success) {
                return res.status(404).json({ error: { code: 404, message: 'Folder not found or unauthorized' } });
            }

            res.status(204).send();
        } catch (error) {
            next(error);
        }
    }
);

export default router;
