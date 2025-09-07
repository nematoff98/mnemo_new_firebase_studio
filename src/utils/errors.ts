import { Request, Response, NextFunction } from 'express';
import { validationResult } from 'express-validator';

export class NotFoundError extends Error {
    statusCode = 404;

    constructor(message = 'Not Found') {
        super(message);
        Object.setPrototypeOf(this, NotFoundError.prototype);
    }
}

export const handleValidationErrors = (req: Request, res: Response, next: NextFunction) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            error: {
                code: 400,
                message: 'Validation failed',
                errors: errors.array(),
            },
        });
    }
    next();
};
