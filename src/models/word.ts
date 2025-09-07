
import pool from '../utils/db';
import { incrementWordsCount, decrementWordsCount } from './folder';

// Define the structure of a Word object to match the database schema
export interface Word {
    id: string;
    user_id: string;
    folder_id: string;
    foreign_word: string;
    translation: string;
    phonetic: string | null;
    image_note: string | null;
    review_count: number;
    correct_count: number;
    created_at: Date;
    updated_at: Date;
}

// Get words for a specific folder with pagination and search, scoped by user
export const getWordsByFolder = async (folderId: string, userId: string, { search, limit = 10, cursor }: { search?: string, limit?: number, cursor?: string }) => {
    const client = await pool.connect();
    try {
        let query = `SELECT * FROM words WHERE folder_id = $1 AND user_id = $2`;
        const values: any[] = [folderId, userId];
        let paramCount = 3;

        if (search) {
            query += ` AND to_tsvector('simple', foreign_word || ' ' || translation) @@ to_tsquery('simple', $${paramCount++})`;
            values.push(search.split(' ').join(' & '));
        }

        if (cursor) {
            // Assumes cursor is the 'created_at' of the last word, for more stable pagination
            query += ` AND created_at > (SELECT created_at FROM words WHERE id = $${paramCount++})`;
            values.push(cursor);
        }

        query += ` ORDER BY created_at ASC LIMIT $${paramCount++}`;
        values.push(limit + 1); // Fetch one extra to determine if there is a next cursor

        const result = await client.query(query, values);

        let nextCursor = null;
        if (result.rows.length > limit) {
            nextCursor = result.rows[limit - 1].id;
            result.rows.pop(); // Remove the extra item
        }

        return {
            words: result.rows,
            nextCursor
        };
    } finally {
        client.release();
    }
};

// createWord is already correctly scoped by userId
export const createWord = async (wordData: any) => {
    const { userId, folderId, foreignWord, translation, phonetic, imageNote } = wordData;
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const insertWordQuery = `
            INSERT INTO words (user_id, folder_id, foreign_word, translation, phonetic, image_note)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING *;
        `;
        const wordValues = [userId, folderId, foreignWord, translation, phonetic, imageNote];
        const wordResult = await client.query(insertWordQuery, wordValues);
        // Atomically update the words_count in the folder
        await incrementWordsCount(folderId, client);
        await client.query('COMMIT');
        return wordResult.rows[0];
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
};


// Update a word, scoped by user, with support for moving folders
export const updateWord = async (id: string, userId: string, updates: Partial<Word> & { folderId?: string }) => {
    const { foreign_word, translation, phonetic, image_note, folderId: newFolderId } = updates;
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        // If folderId is being changed, handle the move atomically
        if (newFolderId) {
            const wordQuery = 'SELECT folder_id FROM words WHERE id = $1 AND user_id = $2 FOR UPDATE';
            const wordResult = await client.query(wordQuery, [id, userId]);

            if (wordResult.rows.length === 0) {
                throw new Error('Word not found or unauthorized');
            }
            const oldFolderId = wordResult.rows[0].folder_id;

            if (oldFolderId !== newFolderId) {
                // Ensure the new folder belongs to the user
                const folderCheckQuery = 'SELECT id FROM folders WHERE id = $1 AND user_id = $2';
                const folderCheckResult = await client.query(folderCheckQuery, [newFolderId, userId]);
                if (folderCheckResult.rows.length === 0) {
                    throw new Error('Target folder not found or unauthorized');
                }

                await decrementWordsCount(oldFolderId, client);
                await incrementWordsCount(newFolderId, client);
            }
        }

        // Build the dynamic update query for other fields
        const setClauses: string[] = [];
        const values: any[] = [];
        let paramCount = 1;

        if (foreign_word !== undefined) {
            setClauses.push(`foreign_word = $${paramCount++}`);
            values.push(foreign_word);
        }
        if (translation !== undefined) {
            setClauses.push(`translation = $${paramCount++}`);
            values.push(translation);
        }
        if (phonetic !== undefined) {
            setClauses.push(`phonetic = $${paramCount++}`);
            values.push(phonetic);
        }
        if (image_note !== undefined) {
            setClauses.push(`image_note = $${paramCount++}`);
            values.push(image_note);
        }
        if (newFolderId !== undefined) {
            setClauses.push(`folder_id = $${paramCount++}`);
            values.push(newFolderId);
        }

        if (setClauses.length > 0) {
            setClauses.push('updated_at = NOW()');
            const updateQuery = `
                UPDATE words
                SET ${setClauses.join(', ')}
                WHERE id = $${paramCount++} AND user_id = $${paramCount++}
                RETURNING *;
            `;
            values.push(id, userId);
            const result = await client.query(updateQuery, values);
            await client.query('COMMIT');
            return result.rows[0];
        } else {
            await client.query('COMMIT');
            return findWordById(id, userId);
        }
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
};


// Delete a word, scoped by user
export const deleteWord = async (id: string, userId: string) => {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        // Ensure the word belongs to the user before deleting
        const selectFolderQuery = 'SELECT folder_id FROM words WHERE id = $1 AND user_id = $2';
        const folderResult = await client.query(selectFolderQuery, [id, userId]);
        if (folderResult.rows.length === 0) {
            // Word not found or doesn't belong to the user
            throw new Error('Word not found or unauthorized');
        }
        const { folder_id: folderId } = folderResult.rows[0];

        const deleteWordQuery = 'DELETE FROM words WHERE id = $1 AND user_id = $2';
        const deleteResult = await client.query(deleteWordQuery, [id, userId]);

        if (deleteResult.rowCount > 0) {
            // Atomically update the words_count in the folder
            await decrementWordsCount(folderId, client);
        }

        await client.query('COMMIT');
        return deleteResult.rowCount > 0;
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
};

// Find a single word by its ID, scoped by user
export const findWordById = async (id: string, userId: string) => {
    const query = 'SELECT * FROM words WHERE id = $1 AND user_id = $2';
    const result = await pool.query(query, [id, userId]);
    return result.rows[0];
};

// Update review counters for a word, scoped by user
export const updateWordCounters = async (wordId: string, userId: string, correct: boolean) => {
    const query = `
        UPDATE words
        SET review_count = review_count + 1, correct_count = correct_count + $1
        WHERE id = $2 AND user_id = $3
        RETURNING *;
    `;
    const values = [correct ? 1 : 0, wordId, userId];
    const result = await pool.query(query, values);
    return result.rows[0];
};

// Get the sequence of word IDs for a study session, scoped by user
export const getWordSequence = async (folderId: string, userId: string) => {
    const query = 'SELECT id FROM words WHERE folder_id = $1 AND user_id = $2 ORDER BY created_at ASC';
    const result = await pool.query(query, [folderId, userId]);
    return result.rows.map(row => row.id);
};

// verifyWordsOwnership is already correctly scoped
export const verifyWordsOwnership = async (userId: string, wordIds: string[]): Promise<boolean> => {
    if (!wordIds || wordIds.length === 0) {
        return true;
    }
    const uniqueWordIds = [...new Set(wordIds)];
    const query = `SELECT COUNT(id) FROM words WHERE user_id = $1 AND id = ANY($2::uuid[])`;
    const result = await pool.query(query, [userId, uniqueWordIds]);
    const count = parseInt(result.rows[0].count, 10);
    return count === uniqueWordIds.length;
};

// getWordsByUser is already correctly scoped
export const getWordsByUser = async (userId: string, folderId?: string): Promise<Word[]> => {
    let query;
    const values: any[] = [userId];
    if (folderId) {
        query = 'SELECT * FROM words WHERE user_id = $1 AND folder_id = $2';
        values.push(folderId);
    } else {
        query = 'SELECT * FROM words WHERE user_id = $1';
    }
    const result = await pool.query<Word>(query, values);
    return result.rows;
};
