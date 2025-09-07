import { Router, Response, NextFunction } from 'express';
import { body } from 'express-validator';
import { protect } from '../utils/auth';
import { updateUser, findUserById } from '../models/user';
import { AuthenticatedRequest } from '../types/express';
import { handleValidationErrors } from '../utils/errors';
import { comparePassword, hashPassword } from '../utils/auth';

const router = Router();

// All routes are protected and operate on the currently authenticated user
router.use(protect);

// GET /me - Get the current user's profile
router.get('/me', (req: AuthenticatedRequest, res: Response) => {
    // req.user is guaranteed to be available by the `protect` middleware
    res.json(req.user);
});

// PATCH /me - Update the current user's profile
router.patch(
    '/me',
    [
        body('fullName').optional().trim().notEmpty().withMessage('Full name cannot be empty'),
        body('interfaceLang').optional().isAlpha().withMessage('Interface language must be alphabetic'),
        body('learnLang').optional().isAlpha().withMessage('Learning language must be alphabetic'),
        body('darkMode').optional().isBoolean().withMessage('Dark mode must be a boolean'),
        body('password').optional().isLength({ min: 8 }).withMessage('Password must be at least 8 characters long'),
        body('oldPassword').if(body('password').exists()).notEmpty().withMessage('Old password is required to change password'),
    ],
    handleValidationErrors,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
        try {
            const userId = String(req.user!.id);
            const { fullName, interfaceLang, learnLang, darkMode, password, oldPassword } = req.body;

            const updates: any = {};
            if (fullName) updates.fullName = fullName;
            if (interfaceLang) updates.interfaceLang = interfaceLang;
            if (learnLang) updates.learnLang = learnLang;
            if (darkMode !== undefined) updates.darkMode = darkMode;

            // Handle password change
            if (password && oldPassword) {
                const user = await findUserById(userId); // Fetch full user object to get password
                if (!user) {
                    return res.status(404).json({ error: { code: 404, message: 'User not found' } });
                }

                const isValid = await comparePassword(oldPassword, user.password);
                if (!isValid) {
                    return res.status(401).json({ error: { code: 401, message: 'Invalid old password' } });
                }
                updates.password = await hashPassword(password);
            }

            const updatedUser = await updateUser(userId, updates);

            res.json(updatedUser);
        } catch (error) {
            next(error);
        }
    }
);

export default router;
