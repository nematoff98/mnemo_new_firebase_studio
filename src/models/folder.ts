import pool from '../utils/db';
import { PoolClient } from 'pg';

// getFoldersByUser is already correctly scoped
export const getFoldersByUser = async (userId: string) => {
    const query = 'SELECT * FROM folders WHERE user_id = $1 ORDER BY updated_at DESC';
    const result = await pool.query(query, [userId]);
    return result.rows;
};

// createFolder is already correctly scoped
export const createFolder = async (folderData: any) => {
    const { userId, name } = folderData;
    const query = `
        INSERT INTO folders (user_id, name)
        VALUES ($1, $2)
        RETURNING *;
    `;
    const values = [userId, name];
    const result = await pool.query(query, values);
    return result.rows[0];
};

// Update a folder, scoped by user
export const updateFolder = async (id: string, userId: string, updates: any) => {
    const { name } = updates;
    const query = `
        UPDATE folders
        SET name = $1, updated_at = NOW()
        WHERE id = $2 AND user_id = $3
        RETURNING *;
    `;
    const values = [name, id, userId];
    const result = await pool.query(query, values);
    return result.rows[0];
};

// Delete a folder, scoped by user
export const deleteFolder = async (id: string, userId: string) => {
    // The ON DELETE CASCADE constraint will automatically delete the words in this folder
    const query = 'DELETE FROM folders WHERE id = $1 AND user_id = $2';
    const result = await pool.query(query, [id, userId]);
    return result.rowCount > 0;
};

// Find a single folder by its ID, scoped by user
export const findFolderById = async (id: string, userId: string) => {
    const query = 'SELECT * FROM folders WHERE id = $1 AND user_id = $2';
    const result = await pool.query(query, [id, userId]);
    return result.rows[0];
};

// Atomically increment the words_count for a folder
export const incrementWordsCount = async (folderId: string, client?: PoolClient) => {
    const db = client || pool;
    const query = 'UPDATE folders SET words_count = words_count + 1 WHERE id = $1';
    await db.query(query, [folderId]);
};

// Atomically decrement the words_count for a folder
export const decrementWordsCount = async (folderId: string, client?: PoolClient) => {
    const db = client || pool;
    const query = 'UPDATE folders SET words_count = words_count - 1 WHERE id = $1';
    await db.query(query, [folderId]);
};
