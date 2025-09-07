import passport from 'passport';
import { Strategy as GoogleStrategy, Profile, VerifyCallback } from 'passport-google-oauth20';
import { findUserByPhone, createUser, findUserById } from '../models/user';
import config from '../config';

const googleOptions = {
    clientID: config.google.clientId || '',
    clientSecret: config.google.clientSecret || '',
    callbackURL: config.google.redirectUri || '/auth/google/callback',
};

passport.use(
    new GoogleStrategy(
        googleOptions,
        async (accessToken: string, refreshToken: string, profile: Profile, done: VerifyCallback) => {
            try {
                if (!profile.id) {
                    return done(new Error('Google profile ID not found'), undefined);
                }
                const googleId = 'google-' + profile.id;
                let user = await findUserByPhone(googleId);

                if (!user) {
                    const newUser = {
                        fullName: profile.displayName || 'Google User',
                        phone: googleId,
                        password: null, // No password for OAuth users
                    };
                    user = await createUser(newUser);
                }

                return done(null, user);
            } catch (error: any) {
                return done(error, undefined);
            }
        }
    )
);

passport.serializeUser((user: any, done) => {
    // user.id is a number here, but passport serializes it to a string for the session
    done(null, user.id);
});

passport.deserializeUser(async (id: string, done) => {
    try {
        // The `id` from the session is a string. `findUserById` expects a string.
        const user = await findUserById(id);
        done(null, user);
    } catch (error) {
        done(error, null);
    }
});

export default passport;
