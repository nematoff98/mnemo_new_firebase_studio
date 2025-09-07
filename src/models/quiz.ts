import pool from '../utils/db';
import { getWordsByUser, Word } from './word';
import { findFolderById } from './folder'; // Import folder model function

const shuffle = (array: any[]) => {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
};

export const generateQuiz = async (userId: string, { folderId, mode = 'w2t', count = 10 }: { folderId?: string, mode?: string, count?: number }) => {
    // If a folderId is provided, verify user has access to it.
    if (folderId) {
        const folder = await findFolderById(folderId, userId);
        if (!folder) {
            throw new Error('Folder not found or unauthorized');
        }
    }

    const wordPool = await getWordsByUser(userId, folderId) as Word[];

    if (wordPool.length < 2) { // Need at least 2 words to create a question with distractors
        return { questions: [], folderId, mode, count };
    }

    const questions: any[] = [];
    const usedWords = new Set<string>();

    for (let i = 0; i < Math.min(count, wordPool.length); i++) {
        const availableWords = wordPool.filter((w: Word) => !usedWords.has(w.id));
        if (availableWords.length === 0) break;

        const correctWord: Word = availableWords[Math.floor(Math.random() * availableWords.length)];
        usedWords.add(correctWord.id);

        let distractors = wordPool.filter((w: Word) => w.id !== correctWord.id);
        shuffle(distractors);
        distractors = distractors.slice(0, 3);

        const questionText = mode === 'w2t' ? correctWord.foreign_word : correctWord.translation;
        const correctOption = mode === 'w2t' ? correctWord.translation : correctWord.foreign_word;

        const options = shuffle([...distractors.map((d: Word) => mode === 'w2t' ? d.translation : d.foreign_word), correctOption]);

        questions.push({
            wordId: correctWord.id,
            question: questionText,
            options,
            correct: correctOption,
        });
    }

    return { questions: shuffle(questions), folderId, mode, count };
};

export const saveQuizSession = async (sessionData: any) => {
    const { userId, folderId, mode, total, correct } = sessionData;

    // If a folderId is provided, verify user has access to it.
    if (folderId) {
        const folder = await findFolderById(folderId, userId);
        if (!folder) {
            throw new Error('Folder not found or unauthorized');
        }
    }

    const query = `
        INSERT INTO quiz_sessions (user_id, folder_id, mode, total, correct)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *;
    `;
    const values = [userId, folderId, mode, total, correct];
    const result = await pool.query(query, values);
    return result.rows[0];
};

// getSessionsByUser is already correctly scoped
export const getSessionsByUser = async (userId: string) => {
    const query = 'SELECT * FROM quiz_sessions WHERE user_id = $1 ORDER BY created_at DESC';
    const result = await pool.query(query, [userId]);
    return result.rows;
};
