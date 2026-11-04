// server/config/jwt.js
// Single source of truth for the JWT signing secret. If this secret is
// missing OR guessable, anyone who knows it can forge a login token for ANY
// user, including admin, without ever knowing a password.
require('dotenv').config();

const MIN_LENGTH = 32;
const PLACEHOLDER_HINTS = [
    'replace_this', 'change_this', 'your_secret', 'long_random_string',
    'paste_the', 'generated', 'secret_here',
];

const secret = (process.env.JWT_SECRET || '').trim();
const looksLikePlaceholder = PLACEHOLDER_HINTS.some((hint) => secret.toLowerCase().includes(hint));

if (!secret || secret.length < MIN_LENGTH || looksLikePlaceholder) {
    console.error(
        'FATAL: JWT_SECRET in .env is missing, shorter than ' + MIN_LENGTH + ' characters, or still a placeholder. ' +
        'Generate a real one by running:\n' +
        '  node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"\n' +
        'then paste the result after JWT_SECRET= in your .env file and restart the server.'
    );
    process.exit(1);
}

module.exports = secret;