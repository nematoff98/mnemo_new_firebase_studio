import { Router, Request, Response, NextFunction } from 'express';
import { body } from 'express-validator';
import passport from '../config/passport';
import { generateToken, hashPassword, comparePassword, protect } from '../utils/auth';
import { createUser, findUserByPhone, findUserById, updateUser } from '../models/user';
import { AuthenticatedRequest } from '../types/express'; // Keep this for reference if needed elsewhere, but avoid direct use in handlers
import { handleValidationErrors } from '../utils/errors';

const router = Router();

// User registration
router.post(
    '/signup',
    [
        body('fullName', 'Full name is required').notEmpty(),
        body('phone', 'A valid phone number is required').isMobilePhone('any'),
        body('password', 'Password must be at least 6 characters long').isLength({ min: 6 }),
    ],
    handleValidationErrors,
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { fullName, phone, password } = req.body;
            const hashedPassword = await hashPassword(password);
            const user = await createUser({ fullName, phone, password: hashedPassword });
            const token = generateToken(String(user.id));
            res.status(201).json({ token });
        } catch (error) {
            next(error);
        }
    }
);

// User login
router.post(
    '/login',
    [
        body('phone', 'A valid phone number is required').isMobilePhone('any'),
        body('password', 'Password is required').notEmpty(),
    ],
    handleValidationErrors,
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { phone, password } = req.body;
            const user = await findUserByPhone(phone);
            if (!user || !user.password) {
                return res.status(401).json({ error: { code: 401, message: 'Invalid credentials' } });
            }
            const isValid = await comparePassword(password, user.password);
            if (!isValid) {
                return res.status(401).json({ error: { code: 401, message: 'Invalid credentials' } });
            }
            const token = generateToken(String(user.id));
            res.json({ token });
        } catch (error) {
            next(error);
        }
    }
);

// Google authentication routes
router.get('/google', passport.authenticate('google', { scope: ['profile', 'email'] }));

router.get(
    '/google/callback',
    passport.authenticate('google', { failureRedirect: '/login', session: false }),
    (req: Request, res: Response) => {
        const user = req.user as { id: number }; // Assert the type of req.user from Passport
        if (!user || !user.id) {
            return res.status(401).json({ error: 'Authentication failed' });
        }
        const token = generateToken(String(user.id));
        res.redirect(`/?token=${token}`);
    }
);

// Link phone number to an existing account
router.post(
    '/link-phone',
    protect,
    [
        body('phone', 'A valid phone number is required').isMobilePhone('any'),
        body('password', 'Password must be at least 6 characters long').isLength({ min: 6 }),
    ],
    handleValidationErrors,
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { phone, password } = req.body;
            const userFromToken = (req as AuthenticatedRequest).user;

            if (!userFromToken || !userFromToken.id) {
                return res.status(401).json({ error: { code: 401, message: 'Unauthorized' } });
            }
            const hashedPassword = await hashPassword(password);
            // The error indicates updateUser expects a string ID. Convert it.
            await updateUser(String(userFromToken.id), { phone, password: hashedPassword });
            res.json({ message: 'Phone linked successfully' });
        } catch (error) {
            next(error);
        }
    }
);

// Get current user details
router.get('/me', protect, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const userFromToken = (req as AuthenticatedRequest).user;

        if (!userFromToken || !userFromToken.id) {
            return res.status(401).json({ error: { code: 401, message: 'Unauthorized' } });
        }

        // The error indicates findUserById expects a string ID. Convert it.
        const user = await findUserById(String(userFromToken.id));
        if (!user) {
            return res.status(404).json({ error: { code: 404, message: 'User not found' } });
        }
        res.json({ id: user.id, fullName: user.fullName, phone: user.phone });
    } catch (error) {
        next(error);
    }
});

export default router;
