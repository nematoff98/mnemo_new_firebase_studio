
import fs from 'fs/promises';
import path from 'path';
import pool from './src/utils/db';

async function initializeDatabase() {
    try {
        console.log('Connecting to the database...');
        const client = await pool.connect();
        console.log('Database connection established.');

        console.log('Reading database schema...');
        const schemaPath = path.join(__dirname, 'src', 'db', 'schema.sql');
        const schemaSQL = await fs.readFile(schemaPath, 'utf-8');
        console.log('Schema read successfully.');

        console.log('Executing schema...');
        await client.query(schemaSQL);
        console.log('Database schema created successfully!');

        client.release();
    } catch (error) {
        console.error('Failed to initialize the database:', error);
        process.exit(1);
    } finally {
        await pool.end();
    }
}

initializeDatabase();
