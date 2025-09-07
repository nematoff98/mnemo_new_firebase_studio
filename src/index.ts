import express, { Request, Response, NextFunction } from 'express';
import 'dotenv/config';
import helmet from 'helmet';
import cors from 'cors';
import passport from './config/passport';
import logger from './utils/logger';
import { NotFoundError } from './utils/errors';
import config from './config';
import { pingDb } from './utils/db';
import { generalLimiter, aiLimiter, ttsLimiter } from './middleware/rate-limiter';
import authRouter from './routes/auth';
import userRouter from './routes/user';
import folderRouter from './routes/folder';
import wordRouter from './routes/word';
import studyRouter from './routes/study';
import quizRouter from './routes/quiz';
import statsRouter from './routes/stats';
import aiRouter from './routes/ai';
import ttsRouter from './routes/tts';
import { version } from '../package.json';

const app = express();

app.use(helmet());

const corsOptions = {
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    credentials: true,
};
app.use(cors(corsOptions));

app.use(express.json());
app.use(passport.initialize());
app.use(logger);
app.use(generalLimiter);

app.use('/auth', authRouter);
app.use('/users', userRouter);
app.use('/folders', folderRouter);
app.use('/words', wordRouter);
app.use('/study', studyRouter);
app.use('/quiz', quizRouter);
app.use('/stats', statsRouter);
app.use('/ai', aiLimiter, aiRouter);
app.use('/tts', ttsLimiter, ttsRouter);

app.get('/health', (req, res) => {
  res.json({ ok: true });
});

app.get('/version', (req, res) => {
    res.json({ version });
});

app.get('/ready', async (req: Request, res: Response, next: NextFunction) => {
    try {
        // Only check for essential runtime variables here
        const requiredEnv = ['DATABASE_URL', 'JWT_SECRET']; 
        const missingEnv = requiredEnv.filter(e => !process.env[e]);

        if (missingEnv.length > 0) {
            return res.status(503).json({ status: 'error', message: `Missing required environment variables: ${missingEnv.join(', ')}` });
        }

        await pingDb();
        res.json({ status: 'ok' });
    } catch (error) {
        next(error);
    }
});

app.get('/db/ping', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await pingDb();
    res.json(result);
  } catch (error) {
    next(error);
  }
});

app.use((req: Request, res: Response, next: NextFunction) => {
  next(new NotFoundError());
});

app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  // Log the full error for debugging, but don't expose it to the client
  console.error(err);

  // Check for pg-related errors
  if (err.code && err.routine) {
    // Handle statement timeout
    if (err.code === '57014') {
      return res.status(503).json({
        error: {
          code: 503,
          message: 'The database operation timed out. Please try again.',
        },
      });
    }

    // For other database errors, send a generic message
    return res.status(500).json({
      error: {
        code: 500,
        message: 'A database error occurred.',
      },
    });
  }

  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    error: {
      code: statusCode,
      message: err.message || 'Internal Server Error',
    },
  });
});

app.listen(config.port, () => {
  console.log(`Server is running on http://localhost:${config.port}`);
});
