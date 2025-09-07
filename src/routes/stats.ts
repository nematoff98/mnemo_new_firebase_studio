import { Router, Response, NextFunction } from 'express';
import { protect } from '../utils/auth';
import { AuthenticatedRequest } from '../types/express';
import { getOverviewStats, getFolderStats, getTrendStats } from '../models/stats';
import { query } from 'express-validator';
import { handleValidationErrors } from '../utils/errors';

const router = Router();

// All routes in this file are protected and scoped to the user
router.use(protect);

// GET /overview - Get high-level statistics for the user
router.get('/overview', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
        const userId = String(req.user!.id);
        const stats = await getOverviewStats(userId);
        res.json(stats);
    } catch (error) {
        next(error);
    }
});

// GET /folders - Get statistics for each of the user's folders
router.get('/folders', async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
        const userId = String(req.user!.id);
        const stats = await getFolderStats(userId);
        res.json(stats);
    } catch (error) {
        next(error);
    }
});

// GET /trend - Get learning trend data over a specified period
router.get(
    '/trend',
    [
        query('period', 'Period must be one of daily, weekly, or monthly')
            .notEmpty()
            .isIn(['daily', 'weekly', 'monthly']),
    ],
    handleValidationErrors,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const userId = String(req.user!.id);
            // The validator ensures that `period` is one of the allowed strings.
            const period = req.query.period as 'daily' | 'weekly' | 'monthly';

            const trendStats = await getTrendStats(userId, period);
            res.json(trendStats);
        } catch (error) {
            next(error);
        }
    }
);

export default router;
