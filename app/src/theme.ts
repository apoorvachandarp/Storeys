import raw from './charms.json'
import { PITCH } from './core'
export const TIMES = [
  { name: 'morning', sky: '#BFE4EE', low: '#FFE0B8', far: '#F2C6A6', ink: '#2A2352', sun: '#FFC94D', x: 14, y: 214, d: 124, panel: '#2A2352', b: ['#1F7079', '#6A4A9C', '#A83F70', '#3B5BA5', '#8C4A32'], clouds: 0, birds: 1, stars: 0 },
  { name: 'afternoon', sky: '#58BCEB', low: '#A9DDF3', far: '#7FC3E2', ink: '#0F2440', sun: '#FFE45C', x: 246, y: 104, d: 96, panel: '#0F2440', b: ['#12646E', '#5C3A94', '#A3315F', '#2C4F9E', '#84401F'], clouds: 1, birds: 0, stars: 0 },
  { name: 'evening', sky: '#FF8E6E', low: '#FFB48F', far: '#E8745F', ink: '#200E2B', sun: '#FFD9A1', x: 226, y: 196, d: 150, panel: '#200E2B', b: ['#1B6570', '#4B1F70', '#A22F57', '#2A3F8F', '#84371F'], clouds: 0, birds: 0, stars: 0 },
  { name: 'night', sky: '#10163A', low: '#1B2352', far: '#232C63', ink: '#FFFFFF', sun: '#FFF0BF', x: 262, y: 112, d: 84, panel: '#0A0D26', b: ['#1C6068', '#553592', '#8C2F5A', '#2C4C9C', '#7C4427'], clouds: 0, birds: 0, stars: 1 },
]
export const THEMES: [string, string, string, string][] = [['Morning', '#FFF1D6', '#2A2352', '#FFD57E'], ['Noon', '#FFFFFF', '#12213A', '#BFE6F8'], ['Sunset', '#FFE6D0', '#2B1420', '#FFBE96'], ['Night', '#181C42', '#E8E5F8', '#4F3F8E'], ['Garden', '#D3E4DC', '#16302E', '#A2CFBD'], ['Black', '#000000', '#D9D3DC', '#47304F'], ['Slate', '#2B2E36', '#DCD8D0', '#5A4A6E']]
export const isDark = (i: number) => i === 3 || i >= 5
export interface Charm { id: string; name: string; how: string; paths: [string, string][] }
export const CHARMS = raw as unknown as Charm[]
export const PLAY = 'M6 3l15 9-15 9z', PAUSE = 'M5 3h5v18H5zM14 3h5v18h-5z'
export const CLASSICS = [
  { file: 'walden', title: 'Walden', author: 'Henry David Thoreau', words: 116000 }, { file: 'time-machine', title: 'The Time Machine', author: 'H. G. Wells', words: 32500 },
  { file: 'frankenstein', title: 'Frankenstein', author: 'Mary Shelley', words: 75000 }, { file: 'alice', title: 'Alice in Wonderland', author: 'Lewis Carroll', words: 26500 },
]
/** Lines from the free classics, word for word as in the included files. For a street where nothing has been read yet. */
export const LINES: [classic: number, line: string][] = [
  [0, 'The mass of men lead lives of quiet desperation.'], [1, 'There is no intelligence where there is no change and no need of change.'], [2, 'Nothing is so painful to the human mind as a great and sudden change.'], [3, 'it’s no use going back to yesterday, because I was a different person then.'],
  [0, 'I had three chairs in my house; one for solitude, two for friendship, three for society.'], [1, 'We are always getting away from the present moment.'], [2, 'Life, although it may only be an accumulation of anguish, is dear to me, and I will defend it.'], [0, 'Time is but the stream I go a-fishing in.'], [0, 'Only that day dawns to which we are awake.'],
]
/** Something to talk about, for any kind of book. {t} is its title and {a} its author. */
export const QUESTIONS = {
  want: ['What made you pick {t}?', 'What do you expect from {t}?', 'Who told you about {t}?', 'What would you like {t} to teach you?'],
  reading: ['What has surprised you so far?', 'Which line would you read out to a friend?', 'What would you ask {a}?', 'Who do you know that should read this?', 'What does this remind you of?', 'What do you think comes next?', 'What don’t you agree with?', 'If this book were a place, where would it be?', 'What are you still wondering about?', 'What do you want to remember from today?', 'Which one word fits this book so far?', 'What would you tell someone who is about to start it?'],
  finished: ['What has stayed with you?', 'Who would you give this book to?', 'What would you ask {a} now?', 'Which moment would you read again?', 'Did it change your mind about anything?', 'How would you describe it in one breath?'],
}
/** Questions for everyone who reads a book together. Only add to the end: everybody has to get the same one. */
export const ASKS = ['Which line would you read out loud to the others?', 'Who in this book would you like to have dinner with?', 'What do you think happens next?', 'What reminded you of someone you know?', 'Where would you like to be while reading this?', 'What do you disagree with so far?', 'Which moment has stayed with you?', 'What would you ask the author?', 'What has this book changed your mind about?', 'Which song goes with this book?', 'What did you nearly skip?', 'If you could walk into one page, which one?', 'What would you leave out?', 'Who else should read this, and why?', 'What surprised you most?', 'What do you hope for at the end?']
export const pane = (w: number, rows: number, cols = 3, x0 = 12) => `M${x0 + (w % cols) * PITCH + 1} ${(rows - 1 - Math.floor(w / cols)) * PITCH + 1}h12v12h-12z`
