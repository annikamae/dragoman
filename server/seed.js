// First-run content. Everything here can be edited later in the admin portal.
const PLANS = [
  // id, name, price_cents, daily_limit, max_chars, files, favourites, history, priority
  ['guest', 'Guest', 0, 5, 500, 0, 0, 0, 0],
  ['free', 'Free', 0, 30, 2000, 0, 0, 1, 0],
  ['premium', 'Premium', 900, 500, 10000, 1, 1, 1, 1],
];
const SETTINGS = { notice: '', support_email: 'support@example.com', signups: '1', guests: '1', maintenance: '0', model: '', daily_cap: '400' };
const FAQS = [
  ['Do I need an account to translate?', 'No. Guests can translate short texts right away, a few times a day. A free account raises the daily limit and keeps your history.'],
  ['Which languages can I use?', 'You can translate between 78 languages in any direction. Leave the source on "Detect language" and Dragoman will recognise what you typed.'],
  ['What does the tone setting do?', 'It changes how the translation addresses the reader. Formal uses polite forms such as usted, vous or Sie. Casual sounds like a message to a friend. The meaning stays the same.'],
  ['When does my daily limit reset?', 'Every day at midnight UTC. Your dashboard shows that moment in your own local time.'],
  ['Which files can I translate?', 'Premium members can translate PDF, Word (.docx), text, Markdown and CSV files, and the words inside PNG, JPEG and WebP images, up to 8 MB each. You receive the translated text, not a copy of the original layout.'],
  ['Why is the microphone button missing?', 'Voice input relies on speech recognition built into the browser. Chrome, Edge and Safari have it; some other browsers do not. Audio playback depends on the voices installed on your device.'],
  ['Are payments real?', 'No. Payments run in test mode only. Use the test card shown at checkout. Real cards are refused and nothing is ever charged.'],
  ['Can I delete my data?', 'Yes. Under Settings you can turn history off, clear it, download everything we hold about you, or delete your account for good.'],
];
const PAGES = {
  about: ['About', `We named this after a job. For six centuries, a dragoman stood between people who could not understand each other: in the courts of Istanbul, in the markets of Cairo, on the quays of Venice. A good one carried more than words. They carried the courtesy, the hesitation and the joke.

## What we are building
A translator that lets you choose how you sound, not only what you say. Text, documents, pictures and speech, in 78 languages, in one quiet place.

## How it works
Dragoman sends your text to Google's Gemini model through our own server and returns the answer to you. The model is good, and it is not infallible. For contracts, medicine and law, ask a human translator.

## Who it is for
Travellers, students, families spread over several countries, and anyone who has written an email three times because they were not sure how it would land.`],
  privacy: ['Privacy Policy', `This policy explains, in plain words, what Dragoman stores and why.

## What you translate
Your text, files and images are sent to the Google Gemini API to be processed. This site uses the free tier of that service, and **Google may use content sent through the free tier to improve its products**. Do not submit private, confidential or company information.

We ask Google not to keep your request as a stored conversation. Uploaded files are processed in memory and are not saved on our server.

## What we store
- **Account:** your name, email, a salted hash of your password, and your preferences.
- **History:** if you are logged in and history is on, the text you enter and the result. You can turn this off at any time.
- **Usage:** the time, type and length of each request, so that limits work. This does not include the text.
- **Guests:** a keyed hash of your network address, used only to count daily requests. We do not store the address itself.
- **Test payments:** the amount, date and last four digits of the test card.

## Who can see it
Administrators can see your name, email, plan and usage counts. The admin portal does not show what you translate.

## Cookies
We use one cookie, which keeps you logged in. Your theme and interface language are kept in your browser. There is no advertising and no tracking.

## Your choices
In Settings you can download your data, clear your history or delete your account. Deleting an account removes your profile, history, sessions and messages to us immediately. Payment records are kept for accounting, without your name or email.`],
  terms: ['Terms of Use', `By using Dragoman you agree to these terms.

## The service
Dragoman provides machine translation and writing help. Results can contain mistakes. Check anything important with a qualified person before you rely on it.

## Your account
Keep your password to yourself and give us an email address that works. You are responsible for what happens under your account.

## Fair use
Do not use Dragoman to break the law, to harass anyone, to get around usage limits, or to process content you have no right to use. We may block accounts that do.

## Your content
What you write stays yours. You allow us to process it only to give you the result you asked for, as described in the Privacy Policy.

## Payments
Payments are in test mode. No real money is taken and no real card should be entered. Premium lasts 30 days and does not renew by itself.

## Changes
This is a project in development. Features and limits may change, and the service may be interrupted.`],
};
export function seed({ get, run }) {
  for (const p of PLANS) run('INSERT OR IGNORE INTO plans VALUES (?,?,?,?,?,?,?,?,?)', ...p);
  for (const [k, v] of Object.entries(SETTINGS)) run('INSERT OR IGNORE INTO settings VALUES (?,?)', k, v);
  for (const [slug, [title, body]] of Object.entries(PAGES)) run('INSERT OR IGNORE INTO pages VALUES (?,?,?,?)', slug, title, body, Date.now());
  if (!get('SELECT 1 FROM faqs')) FAQS.forEach(([q, a], i) => run('INSERT INTO faqs (q, a, sort) VALUES (?,?,?)', q, a, (i + 1) * 10));
}
