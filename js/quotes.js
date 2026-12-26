// Short lines written for Dayweave. One is shown each day.
const QUOTES = [
  'Small steps still move you forward.', 'Start with the one that matters most.', 'A calm plan beats a busy mind.',
  'Done is better than perfect.', 'One thing at a time, all the way through.', 'You only have to do today.',
  'Rest is part of the plan too.', 'Begin before you feel ready.', 'Steady days make strong weeks.',
  'Leave room for what you enjoy.', 'Every finished task clears your head.', 'It is fine to change the plan.',
  'Protect your best hours.', 'Finish one thing, then smile.', 'Progress counts, even on slow days.',
];
export const quoteFor = date => QUOTES[Math.round(Date.parse(date) / 864e5) % QUOTES.length];
