// Rules follow the approved Git process (Conventional Commits section).

// Scopes of the api repository. "release" is used by chore(release): X.Y.Z.
const SCOPES = [
  'api',
  'db',
  'auth',
  'rooms',
  'game',
  'chat',
  'words',
  'admin',
  'docker',
  'deps',
  'ci',
  'docs',
  'release',
];

// A letter of any script other than Latin (Cyrillic, Greek, CJK...).
// Digits, punctuation and symbols such as → or — are allowed.
const NON_LATIN_LETTER = /(?!\p{Script=Latin})\p{L}/u;

// Git puts its own comments and, with --verbose, the diff below this line.
const SCISSORS = '# ------------------------ >8 ------------------------';

/** Everything in the repository is written in English, so only Latin letters are allowed. */
function latinOnly({ raw }) {
  const message = (raw ?? '')
    .split(SCISSORS)[0]
    .split('\n')
    .filter((line) => !line.startsWith('#'))
    .join('\n');
  const match = message.match(NON_LATIN_LETTER);

  return [
    match === null,
    `commit message must be in English: found the non-Latin letter "${match?.[0]}"`,
  ];
}

export default {
  extends: ['@commitlint/config-conventional'],
  plugins: [{ rules: { 'latin-only': latinOnly } }],
  rules: {
    'type-enum': [
      2,
      'always',
      ['feat', 'fix', 'perf', 'refactor', 'test', 'docs', 'build', 'ci', 'chore', 'revert'],
    ],
    'scope-enum': [2, 'always', SCOPES],
    'scope-empty': [2, 'never'],
    'header-max-length': [2, 'always', 72],
    'subject-case': [2, 'always', 'lower-case'],
    'subject-full-stop': [2, 'never', '.'],
    'latin-only': [2, 'always'],
  },
};
