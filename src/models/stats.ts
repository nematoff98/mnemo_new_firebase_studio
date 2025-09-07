import pool from '../utils/db';

export const getOverviewStats = async (userId: string) => {
    const query = `
        SELECT
            COUNT(*) AS total_words,
            COALESCE(SUM(review_count), 0)::int AS total_reviews,
            COALESCE(SUM(correct_count), 0)::int AS total_correct
        FROM words
        WHERE user_id = $1;
    `;
    const result = await pool.query(query, [userId]);
    const { total_words, total_reviews, total_correct } = result.rows[0];

    const accuracyPercent = total_reviews > 0 ? (total_correct / total_reviews) * 100 : 0;

    return {
        totalWords: parseInt(total_words, 10),
        totalReviews: total_reviews,
        accuracyPercent: parseFloat(accuracyPercent.toFixed(2)),
    };
};

export const getFolderStats = async (userId: string) => {
    const query = `
        SELECT
            f.id,
            f.name,
            f.created_at,
            f.updated_at,
            f.words_count,
            COALESCE(SUM(w.correct_count), 0)::int AS total_correct,
            COALESCE(SUM(w.review_count), 0)::int AS total_reviews
        FROM folders f
        LEFT JOIN words w ON f.id = w.folder_id
        WHERE f.user_id = $1
        GROUP BY f.id
        ORDER BY f.updated_at DESC;
    `;
    const result = await pool.query(query, [userId]);

    return result.rows.map(row => {
        const { id, name, created_at, updated_at, words_count, total_reviews, total_correct } = row;
        const accuracyPercent = total_reviews > 0 ? (total_correct / total_reviews) * 100 : 0;

        return {
            id,
            name,
            created_at,
            updated_at,
            words_count: parseInt(words_count, 10),
            stats: {
                totalWords: parseInt(words_count, 10),
                totalReviews: total_reviews,
                accuracyPercent: parseFloat(accuracyPercent.toFixed(2)),
            },
        };
    });
};

export const getTrendStats = async (userId: string, period: 'daily' | 'weekly' | 'monthly' = 'daily') => {
    let dateKeyExpression: string;

    switch (period) {
        case 'monthly':
            dateKeyExpression = "TO_CHAR(created_at, 'YYYY-MM')";
            break;
        case 'weekly':
            dateKeyExpression = "TO_CHAR(created_at, 'IYYY-IW')";
            break;
        case 'daily':
        default:
            dateKeyExpression = "TO_CHAR(created_at, 'YYYY-MM-DD')";
            break;
    }

    const query = `
        SELECT
            ${dateKeyExpression} AS date,
            SUM(total)::int AS total,
            SUM(correct)::int AS correct
        FROM quiz_sessions
        WHERE user_id = $1
        GROUP BY date
        ORDER BY date ASC;
    `;

    const result = await pool.query(query, [userId]);
    return result.rows;
};
