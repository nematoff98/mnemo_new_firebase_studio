import pool from '../utils/db';
import { v4 as uuidv4 } from 'uuid';

export const createUser = async (userData: any) => {
    const { fullName, phoneNumber, googleId, passwordHash, interfaceLang, learnLang, darkMode } = userData;
    const query = `
        INSERT INTO users (full_name, phone_number, google_id, password_hash, interface_lang, learn_lang, dark_mode)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *;
    `;
    const values = [fullName, phoneNumber, googleId, passwordHash, interfaceLang || 'en', learnLang || 'es', darkMode || false];
    const result = await pool.query(query, values);
    return result.rows[0];
};

export const findUserByPhone = async (phone: string) => {
    const query = 'SELECT * FROM users WHERE phone_number = $1';
    const result = await pool.query(query, [phone]);
    return result.rows[0];
};

export const findUserByGoogleId = async (googleId: string) => {
    const query = 'SELECT * FROM users WHERE google_id = $1';
    const result = await pool.query(query, [googleId]);
    return result.rows[0];
};

export const findUserById = async (id: string) => {
    const query = 'SELECT * FROM users WHERE id = $1';
    const result = await pool.query(query, [id]);
    return result.rows[0];
};

export const updateUser = async (id: string, updates: any) => {
    const {
        fullName,
        phoneNumber,
        passwordHash,
        interfaceLang,
        learnLang,
        darkMode
    } = updates;

    // Build the query dynamically based on the fields to update
    const setClauses = [];
    const values = [];
    let paramCount = 1;

    if (fullName !== undefined) {
        setClauses.push(`full_name = $${paramCount++}`);
        values.push(fullName);
    }
    if (phoneNumber !== undefined) {
        setClauses.push(`phone_number = $${paramCount++}`);
        values.push(phoneNumber);
    }
    if (passwordHash !== undefined) {
        setClauses.push(`password_hash = $${paramCount++}`);
        values.push(passwordHash);
    }
    if (interfaceLang !== undefined) {
        setClauses.push(`interface_lang = $${paramCount++}`);
        values.push(interfaceLang);
    }
    if (learnLang !== undefined) {
        setClauses.push(`learn_lang = $${paramCount++}`);
        values.push(learnLang);
    }
    if (darkMode !== undefined) {
        setClauses.push(`dark_mode = $${paramCount++}`);
        values.push(darkMode);
    }

    if (setClauses.length === 0) {
        // No fields to update, just return the current user data
        return findUserById(id);
    }

    values.push(id);
    const query = `
        UPDATE users
        SET ${setClauses.join(', ')}, updated_at = NOW()
        WHERE id = $${paramCount}
        RETURNING *;
    `;

    const result = await pool.query(query, values);
    return result.rows[0];
};
