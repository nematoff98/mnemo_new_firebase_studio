import { Pool } from 'pg';
import config from '../config';

const pool = new Pool({
    connectionString: config.databaseUrl,
    statement_timeout: 5000, // 5 seconds
});
    
export const pingDb = async () => {
    try {
        await pool.query('SELECT 1');
        return { db: 'up' };
    } catch (error) {
        console.error('Database ping failed:', error);
        throw new Error('Database is not responsive');
    }
};

export default pool;
