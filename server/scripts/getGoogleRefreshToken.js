// server/scripts/getGoogleRefreshToken.js
// Run ONCE:  node scripts/getGoogleRefreshToken.js
// Opens a small local page, you sign in with the Google account whose
// calendar should receive the appointments, and it prints the
// GOOGLE_REFRESH_TOKEN to paste into .env.
require('dotenv').config();
const http = require('http');
const { auth } = require('@googleapis/calendar');

const PORT = 5055;
const REDIRECT_URI = `http://localhost:${PORT}/oauth2callback`;

if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    console.error('Put GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env first.');
    process.exit(1);
}

const oauth2 = new auth.OAuth2(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET, REDIRECT_URI);

const url = oauth2.generateAuthUrl({
    access_type: 'offline',  // gives us a refresh token
    prompt: 'consent',       // makes Google always return it
    scope: ['https://www.googleapis.com/auth/calendar.events'],
});

const server = http.createServer(async (req, res) => {
    if (!req.url.startsWith('/oauth2callback')) {
        res.writeHead(404);
        return res.end();
    }
    const code = new URL(req.url, `http://localhost:${PORT}`).searchParams.get('code');
    if (!code) {
        res.writeHead(400);
        return res.end('No code received from Google.');
    }
    try {
        const { tokens } = await oauth2.getToken(code);
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Done! You can close this tab and go back to the terminal.');

        if (!tokens.refresh_token) {
            console.error('\nGoogle did not send a refresh token. Remove ApolloCare at https://myaccount.google.com/permissions and run this again.');
        } else {
            console.log('\nPaste this line into server/.env:\n');
            console.log(`GOOGLE_REFRESH_TOKEN=${tokens.refresh_token}\n`);
        }
    } catch (err) {
        res.writeHead(500);
        res.end('Something went wrong. See the terminal.');
        console.error('Could not get the token:', err.message);
    }
    server.close();
});

server.listen(PORT, () => {
    console.log('\n1. Open this link in your browser:\n');
    console.log(url);
    console.log('\n2. Sign in, press Continue / Allow, then come back here.\n');
});