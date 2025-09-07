import dotenv from 'dotenv';
dotenv.config();

const config = {
    port: process.env.PORT || 8080,
    version: process.env.npm_package_version || 'unknown',
    databaseUrl: 'postgresql://postgres:19980524@localhost:5432/mnemo_new',
    jwtSecret: process.env.JWT_SECRET || 'your-secret-key',
    google: {
        clientId: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        redirectUri: process.env.GOOGLE_REDIRECT_URI
    }
};

export default config;
