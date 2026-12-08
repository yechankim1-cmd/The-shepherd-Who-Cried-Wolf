// Narrative graph. mood: day | dusk | night | dawn. chars: list of sprite keys.
const S = 'Shepherd';
const V = 'Villager';
const K = 'Skeptical Villager';
const N = 'Narrator';

export const STORY = {
  s1: {
    title: 'Scene 1 · Alone on the Hill', bg: 'hill', mood: 'day', chars: ['shepherd', 'sheep'],
    lines: [[N, "A young shepherd guards the village's flock alone on the hill all day."]],
    question: 'How does the shepherd spend the long day?',
    choices: [['Cry "Wolf!" for fun', 's1a'], ['Endure the day in silence', 's1b'], ['Honestly ask the villagers for help', 's1c']],
  },
  s1a: {
    bg: 'hill', mood: 'day', chars: ['shepherd', 'villagers', 'sheep'], alarm: true,
    lines: [[N, 'For fun, he repeatedly cries “Wolf!” over several days.']],
    next: 'e1',
  },
  e1: {
    ending: 'Ending 1 · The Original Fable',
    text: 'The villagers lose trust and ignore a real warning. The sheep are lost.',
    bg: 'hill', mood: 'night', chars: ['shepherd'], buttons: [['Restart', 'title']],
  },
  s1b: {
    bg: 'hill', mood: 'dusk', chars: ['shepherd', 'sheep'],
    lines: [[N, 'Exhausted from watching alone, he falls asleep at dusk.']],
    next: 's2',
  },
  s1c: {
    bg: 'village', mood: 'day', chars: ['shepherd', 'villagers'],
    lines: [
      [N, 'He honestly tells the villagers that watching alone leaves blind spots and asks for help.'],
      [N, 'The villagers agree to share responsibility and establish a rotating watch together.'],
    ],
    next: 's3',
  },
  s2: {
    title: 'Scene 2 · After the Attack', bg: 'hill', mood: 'night', chars: ['wolf', 'sheep'], bleat: true,
    lines: [[N, 'While he sleeps, a wolf attacks and takes some of the sheep.']],
    next: 's2b',
  },
  s2b: {
    bg: 'village', mood: 'dusk', chars: ['shepherd', 'villagers'],
    lines: [[N, 'Shaken by the loss, the villagers realize one person cannot cover the hill and establish a rotating watch together.']],
    next: 's3',
  },
  s3: {
    title: 'Scene 3 · Weeks Later', bg: 'village', mood: 'day', chars: ['shepherd', 'villagers'],
    lines: [[N, 'After several weeks of sharing the watch, no wolf has appeared. Some villagers feel the watch may no longer be necessary. They gather to discuss whether to stop it and ask for the shepherd’s opinion.']],
    question: 'What does the shepherd say?',
    choices: [['"Yes. We’re safe now."', 'e2'], ['"No. The wolf is still a threat. We need to stay ready."', 's3b']],
  },
  e2: {
    ending: 'Ending 2 · A False Sense of Safety',
    text: 'The watch ends. Days later, a wolf appears unopposed and the sheep are lost.',
    bg: 'hill', mood: 'night', chars: ['wolf'], buttons: [['Try Again', 's3', 1]],
  },
  s3b: {
    bg: 'village', mood: 'day', chars: ['shepherd', 'villagers'],
    lines: [[N, 'The shepherd proposes drill training to test and strengthen the village’s alarm system.']],
    next: 's4',
  },
  s4: {
    title: 'Scene 4 · The Village Prepares', bg: 'village', mood: 'day', chars: ['shepherd', 'villagers'],
    lines: [[N, 'The villagers agree to strengthen their alarm system through drill training and choose a method together.']],
    question: 'Which training method do the villagers adopt?',
    choices: [['Scheduled drills (announced in advance)', 's4a'], ['Surprise drills approved by a majority vote (timing unknown to participants)', 's4b']],
  },
  s4a: {
    bg: 'village', mood: 'day', chars: ['villagers', 'shepherd'],
    lines: [
      [N, 'The village practices at fixed, predictable times.'],
      [N, 'Over time, people grow accustomed to the schedule and respond more slowly.'],
    ],
    next: 's4a2',
  },
  s4a2: {
    bg: 'hill', mood: 'night', chars: ['shepherd', 'wolf', 'sheep'], alarm: true,
    lines: [[N, 'One night, a real wolf attacks on a non-drill day. Thinking nothing was scheduled, nobody comes in time.']],
    next: 'e3',
  },
  e3: {
    ending: 'Ending 3 · Unscheduled Attack',
    text: 'The response is too late, and most of the sheep are lost.',
    bg: 'hill', mood: 'night', chars: ['sheep'], buttons: [['Try Again', 's4', 1]],
  },
  s4b: {
    bg: 'village', mood: 'dusk', chars: ['shepherd', 'villagers'], alarm: true,
    lines: [
      [N, 'At the first surprise drill, the shepherd falsely cries out.'],
      [S, 'Wolf! Wolf!'],
      [N, 'Villagers rush out and find no wolf.'],
      [V, 'You used us without our consent. A lie is wrong even if it helps us.'],
    ],
    question: 'How should the shepherd respond?',
    choices: [['"Trust me. I only lied to protect the village."', 'm1'], ['"Let’s test what these drills actually do for our village, and organize them together."', 'm2']],
  },
  m1: {
    bg: 'village', mood: 'dusk', chars: ['shepherd', 'villagers'],
    lines: [
      [S, 'Trust me. I only lied to protect the village.'],
      [V, 'Even if you meant well, you lied. A good result cannot make a lie right.'],
      [N, 'Unconvinced villagers walk away.'],
      [V, 'We will not run for a liar again.'],
    ],
    next: 'e4',
  },
  e4: {
    ending: 'Ending 4 · Moral Rejection',
    text: 'At the next real alarm, many stay home. Too few answer the call, and the sheep are lost.',
    bg: 'village', mood: 'night', chars: ['shepherd'], buttons: [['Try Again', 's4b', 4]],
  },
  m2: {
    bg: 'village', mood: 'day', chars: ['shepherd', 'villagers'],
    lines: [
      [S, 'Let’s test what these drills actually do for our village, and organize them together.'],
      [N, 'Villagers agree on designated rotating organizers, unexpected timing and immediate disclosure.'],
      [N, 'A skeptic still believes lying is wrong, but agrees to observe a trial before deciding.'],
    ],
    next: 'm2b',
  },
  m2b: {
    bg: 'village', mood: 'dusk', chars: ['villagers', 'shepherd'], alarm: true,
    lines: [
      [V, 'Wolf! Wolf!'],
      [N, 'Neighbors respond faster as the drills continue.'],
    ],
    next: 'm2c',
  },
  m2c: {
    bg: 'village', mood: 'day', chars: ['villagers', 'shepherd'],
    lines: [[N, 'After seeing improved readiness, the skeptic volunteers to lead a drill and immediately reveals the truth afterward.']],
    next: 'm2d',
  },
  m2d: {
    bg: 'village', mood: 'night', chars: ['villagers', 'shepherd'], alarm: true,
    lines: [
      [K, 'Wolf! Wolf!'],
      [N, 'Neighbors arrive in moments.'],
      [K, 'It was a drill. I chose tonight, and I am telling you now.'],
    ],
    next: 'm2e',
  },
  m2e: {
    bg: 'hill', mood: 'night', chars: ['villagers', 'shepherd', 'wolf', 'sheep'], alarm: true,
    lines: [
      [N, 'After weeks of training, a real wolf attacks.'],
      [S, 'WOLF!'],
      [N, 'The villagers respond immediately, drive it away and protect the flock.'],
    ],
    next: 'm2f',
  },
  m2f: {
    bg: 'hill', mood: 'dawn', chars: ['villagers', 'shepherd', 'sheep'],
    lines: [
      [N, 'The skeptic reflects:'],
      [K, 'I thought every lie was wrong, whatever happened. But we tested these drills together, and they saved our flock. We should judge lies by their actual effects on our community.'],
    ],
    next: 'e5',
  },
  e5: {
    ending: 'Ending 5 · The Flock Is Saved',
    text: 'Together, they protect the village’s flock.',
    bg: 'hill', mood: 'dawn', chars: ['villagers', 'shepherd', 'sheep'],
    buttons: [['Restart', 'title'], ['End Story', 'credits']],
  },
};
