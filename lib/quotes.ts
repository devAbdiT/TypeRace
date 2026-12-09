export interface QuoteEntry {
  text: string;
  author: string;
}

export const QUOTES: QuoteEntry[] = [
  { text: 'Simplicity is prerequisite for reliability. Write code that humans can read before computers execute it.', author: 'Edsger W. Dijkstra' },
  { text: 'Programs must be written for people to read, and only incidentally for machines to execute.', author: 'Harold Abelson' },
  { text: 'First, solve the problem. Then, write the code. Rushing to the keyboard only multiplies the rework.', author: 'John Johnson' },
  { text: 'Any fool can write code that a computer can understand. Good programmers write code that humans can understand.', author: 'Martin Fowler' },
  { text: 'Make it work, make it right, make it fast. Never optimize before you have measured where time actually goes.', author: 'Kent Beck' },
  { text: 'Talk is cheap. Show me the code. Ideas become real only when you test them against reality.', author: 'Linus Torvalds' },
  { text: 'The best way to predict the future is to invent it, one careful iteration at a time.', author: 'Alan Kay' },
  { text: 'Premature optimization is the root of all evil in programming. Clarity should always come first.', author: 'Donald Knuth' },
  { text: 'Discipline is choosing between what you want now and what you want most in the long run.', author: 'Abraham Lincoln' },
  { text: 'We are what we repeatedly do. Excellence, then, is not an act, but a steady daily habit.', author: 'Will Durant' },
  { text: 'It does not matter how slowly you go as long as you do not stop moving forward.', author: 'Confucius' },
  { text: 'Success is the sum of small efforts, repeated day in and day out without losing patience.', author: 'Robert Collier' },
  { text: 'Do the hard jobs first. The easy jobs will take care of themselves once momentum begins.', author: 'Dale Carnegie' },
  { text: 'Quality is not an act, it is a habit practiced even when nobody else is watching.', author: 'Aristotle' },
  { text: 'The secret of getting ahead is getting started, then breaking overwhelming tasks into small manageable steps.', author: 'Mark Twain' },
  { text: 'In the middle of difficulty lies opportunity for those who stay calm and keep practicing.', author: 'Albert Einstein' },
  { text: 'Precision beats power, and timing beats speed. Smoothness on the keyboard naturally creates velocity.', author: 'Conor McGregor' },
  { text: 'Slow is smooth, and smooth is fast. Focus on accuracy first and speed will follow.', author: 'U.S. Navy SEALs' },
  { text: 'You miss one hundred percent of the shots you never take, so start before you feel ready.', author: 'Wayne Gretzky' },
  { text: 'Whether you think you can, or you think you cannot, you are usually right about the outcome.', author: 'Henry Ford' },
  { text: 'Knowledge is power, but applied knowledge practiced every morning transforms your entire craft.', author: 'Francis Bacon' },
  { text: 'Stay hungry, stay foolish, and keep building things that genuinely help other people.', author: 'Steve Jobs' },
  { text: 'Code never lies, comments sometimes do. Read the implementation carefully when debugging tricky state.', author: 'Ron Jeffries' },
  { text: 'Before software can be reusable it first has to be usable in a single real-world context.', author: 'Ralph Johnson' },
  { text: 'Perfection is achieved not when there is nothing more to add, but when there is nothing left to take away.', author: 'Antoine de Saint-Exupery' },
  { text: 'An investment in knowledge always pays the best interest over the course of a career.', author: 'Benjamin Franklin' },
  { text: 'Hard work beats talent when talent fails to work hard and stay consistent.', author: 'Tim Notke' },
  { text: 'Fall seven times and stand up eight. Every mistake is simply feedback for the next attempt.', author: 'Japanese Proverb' },
  { text: 'The only way to do great work is to love what you do and care about every detail.', author: 'Steve Jobs' },
  { text: 'Action is the foundational key to all success; plans only matter once they are executed.', author: 'Pablo Picasso' },
];

export function getRandomQuote(): QuoteEntry {
  return QUOTES[Math.floor(Math.random() * QUOTES.length)];
}
