const name = process.argv[2] ?? 'this command';
console.log(
  `${name}: not available. Journey screenshots come from the Scorpion docs export (pnpm sync); ` +
    'the KB-run fallback is in docs/backlog.md (decided in K3, question Q2).',
);
export {};
