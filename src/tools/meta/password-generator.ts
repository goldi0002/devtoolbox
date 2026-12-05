import { lazy } from "react";
import type { ToolMeta } from "../tool-meta";
export const PASSWORD_GENERATOR_META: ToolMeta = {
    slug: 'password-generator',
    name: 'Password Generator',
    description: 'Generate strong random passwords with custom length, symbols and character types, using the Web Crypto API in your browser. Free, nothing sent or stored.',
    category: 'generate-tools',
    tag: 'generate',
    keywords: ['password generator', 'random password generator', 'strong password generator', 'secure password generator', 'generate password', 'password maker'],
    toolComponent: lazy(() => import('../../components/tools/generate-tools/PasswordGenerator')),
    about: {
        summary:
            'A strong password is long, random, and unique to one account. Length and randomness matter most: 16 or more random characters, or a passphrase of four to six random words, resists guessing and brute-force attacks, while reusing a password lets one breach unlock many accounts. A password manager makes that practical. This generator builds such passwords in your browser with the Web Crypto API, so nothing you generate is sent or stored.',
        useCases: [
            'Creating a strong, unique password for a new account',
            'Replacing a weak or reused password after a breach notice',
            'Meeting a site\'s rules by choosing length and which character types to include',
            'Generating shared secrets or test credentials for staging environments',
            'Producing a batch of passwords at once for provisioning accounts',
        ],
        features: [
            'Random bytes from crypto.getRandomValues, not Math.random',
            'Length from 4 to 64 characters',
            'Switch uppercase, lowercase, numbers and symbols on or off independently',
            'Optionally exclude look-alike characters such as I, l, 1, O and 0',
            'Strength rating for each generated password',
            'Batch generation of up to 50 passwords, each copyable',
            'Runs locally: generated passwords are never transmitted or stored',
        ],
        tip: 'Pick the longest length the site allows and let a password manager remember it. Each extra random character multiplies the number of possibilities an attacker must search.',
    },
    addedAt: '2026-03-15',
    complexity: 'moderate',
    featured: false,
    isNew: true,
    status: 'stable',
    seo: {
        title: 'Password Generator: Free, Secure, Runs in Your Browser',
        description: 'Generate strong random passwords instantly: choose length, symbols and character types. 100% in your browser, nothing is sent or stored.',
        applicationCategory: 'SecurityApplication',
        extraKeywords: [
            'password generator',
            'random password generator',
            'strong password generator',
            'secure password generator',
            'generate password online',
            '16 character password generator',
            'password generator no tracking',
            'password generator client-side',
            'how long should a password be',
            'what is a strong password',
        ],
    },
    guide: {
        sections: [
            {
                heading: 'How long should a password be?',
                paragraphs: [
                    'Use at least 12 to 16 random characters for most accounts, and 20 or more for your password manager, email and banking. Length matters more than complexity: every extra random character multiplies the number of possible passwords.',
                    'NIST SP 800-63B, the US guidance on digital identity, favours length and screening over composition rules. It advises allowing long passwords (at least 64 characters), checking new passwords against lists of known-breached ones, and not forcing arbitrary rules such as "one symbol, one capital" or periodic changes.',
                ],
            },
            {
                heading: 'What makes a password strong?',
                paragraphs: [
                    'Three things: length, randomness and uniqueness. A strong password is long enough to be impractical to search, chosen by a random process rather than by a person, and never reused on another site.',
                    'Strength is measured in bits of entropy. For a password built from random characters: **entropy = length x log2(pool size)**, where the pool is the number of characters each position can take. Each extra bit doubles the guesses needed.',
                    'Worked example: 16 characters drawn from the 94 printable ASCII symbols give 16 x log2(94) = 16 x 6.55, about 105 bits. With all four character types enabled, this generator draws from a slightly smaller pool of 88 characters, which gives 16 x log2(88), about 103 bits.',
                ],
                table: {
                    head: ['Password', 'Pool', 'Approx. entropy'],
                    rows: [
                        ['8 characters, letters and digits', '62', '48 bits'],
                        ['12 characters, letters and digits', '62', '71 bits'],
                        ['16 characters, letters and digits', '62', '95 bits'],
                        ['16 characters, all printable ASCII', '94', '105 bits'],
                        ['20 characters, all printable ASCII', '94', '131 bits'],
                        ['5 random words (7,776-word list)', '7,776', '65 bits'],
                        ['6 random words (7,776-word list)', '7,776', '78 bits'],
                    ],
                },
            },
            {
                heading: 'Passphrase or random password: which is better?',
                paragraphs: [
                    'Both are strong if they are truly random. A random character password packs more entropy into fewer characters, so it suits anything a password manager fills in for you. A passphrase of 4 to 6 words chosen at random (for example with dice and a word list) is easier to type and remember, so it suits the few secrets you must know by heart, such as a password manager master password.',
                    'The words must be picked randomly. A phrase you invent, such as a song lyric or quote, is far weaker than its length suggests. This page generates character passwords; to see how a passphrase scores, test it with the [Password Strength Analyzer](/password-strength-analyzer).',
                ],
            },
            {
                heading: 'Is it safe to use an online password generator?',
                paragraphs: [
                    'It is safe only if the passwords are created on your device. This generator runs entirely in your browser, using `crypto.getRandomValues`, the browser\'s cryptographically secure random source. Generated passwords are not transmitted or stored.',
                    'You can check this yourself: open your browser developer tools, switch to the Network tab, and click Generate. No request appears. You can also turn off your internet connection after the page loads and it keeps working.',
                ],
            },
            {
                heading: 'Should I use a password manager?',
                paragraphs: [
                    'Yes, for almost everyone. A password manager lets you use a different long random password on every site without memorising any of them, and it fills them in only on the correct site, which helps against phishing. Protect it with one strong passphrase and turn on two-factor authentication.',
                    'If you build software that stores passwords, never store them in plain text. Hash them with a slow, salted algorithm such as bcrypt; you can experiment with the [Bcrypt Generator](/bcrypt-generator).',
                ],
            },
            {
                heading: 'Common password mistakes',
                paragraphs: [
                    '**Reusing passwords.** One breached site then exposes every account that shares the password.',
                    '**Making it memorable.** Names, dates, keyboard patterns and "Password1!" style substitutions are the first things attackers try.',
                    '**Choosing short but complex.** Eight characters with symbols is weaker than sixteen plain random characters.',
                    '**Sharing passwords in chat or email.** Use a password manager\'s sharing feature instead.',
                    '**Skipping two-factor authentication.** A strong password is one layer; a second factor covers the case where it leaks anyway.',
                    'For a deeper walkthrough, read [How Long Should a Password Be?](/blog/how-long-should-a-password-be).',
                ],
            },
        ],
        "steps": [
            {
                "name": "Set the length",
                "text": "Choose a length between 4 and 64 characters. Use 16 or more for most accounts; longer is stronger."
            },
            {
                "name": "Choose character types",
                "text": "Turn uppercase, lowercase, numbers and symbols on or off to match the site's password rules."
            },
            {
                "name": "Exclude look-alike characters",
                "text": "Optionally remove ambiguous characters such as 0, O, l and 1 so the password is easier to read aloud or type."
            },
            {
                "name": "Generate and copy",
                "text": "Check the strength rating, copy the password, or create a batch of up to 50 at once."
            },
            {
                "name": "Save it in a password manager",
                "text": "Paste the password into your password manager and the site's form. Use a different password for every account."
            }
        ],
        "faqs": [
            {
                "question": "What is a strong password?",
                "answer": "A strong password is long, random and used for only one account. Aim for 16 or more random characters, or a passphrase of 4 to 6 random words. Avoid names, dates and patterns, because attackers try those first."
            },
            {
                "question": "How long should a password be?",
                "answer": "Use at least 12 to 16 characters for most accounts and 20 or more for important ones such as email, banking and your password manager. Length adds more strength than complexity rules, which is also the direction of NIST SP 800-63B."
            },
            {
                "question": "Is it safe to use an online password generator?",
                "answer": "It is safe if the password is created in your browser and never sent anywhere. This generator runs locally with crypto.getRandomValues. To verify, open the Network tab in developer tools and generate a password: no request is made."
            },
            {
                "question": "Are the generated passwords truly random?",
                "answer": "They are created with crypto.getRandomValues, the browser's cryptographically secure random source, rather than the predictable Math.random. Nothing is derived from your input or your device details."
            },
            {
                "question": "Are my passwords stored or sent anywhere?",
                "answer": "No. Passwords are generated in your browser and are never transmitted. Nothing is saved, so a password is gone once you leave or regenerate. Copy it into your password manager right away."
            },
            {
                "question": "Should I use a passphrase or a random password?",
                "answer": "Use a random password for anything a password manager fills in, and a passphrase of 4 to 6 randomly chosen words for secrets you must remember. A passphrase is only strong if the words are picked at random, not invented."
            },
            {
                "question": "Do symbols and numbers make a password stronger?",
                "answer": "They help a little, but length helps more. Adding symbols enlarges the pool of characters, while each extra character multiplies the possibilities. A 16-character letters-and-digits password has about 95 bits of entropy, more than a 12-character one with symbols."
            },
            {
                "question": "How often should I change my passwords?",
                "answer": "Only when there is a reason, such as a breach or suspected compromise. NIST SP 800-63B advises against forced periodic changes because they push people toward weaker, predictable passwords. Use a unique strong password and two-factor authentication instead."
            },
            {
                "question": "Should I exclude ambiguous characters?",
                "answer": "Only if you will read or type the password by hand. Excluding them slightly reduces the character pool, so add a character or two of length to compensate."
            }
        ],
        "example": {
            "title": "A 20-character password using all four character types. Yours will differ.",
            "input": "Length: 20\nUppercase, lowercase, numbers, symbols",
            "output": "vR7#qLm2@Zx9!eTk4$Wp",
            "inputLabel": "Settings",
            "outputLabel": "Result"
        }
    },
}
