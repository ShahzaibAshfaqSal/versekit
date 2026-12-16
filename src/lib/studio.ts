export const costs = { lyrics: 5, prompt: 2 };
export type Mode = keyof typeof costs;

// Spaces and invisible formatting marks alone are an empty brief.
export function hasIdea(idea: string) {
  return !/[\0\p{Cs}]/u.test(idea) && /[^\s\p{Cf}\p{Cc}\p{M}]/u.test(idea);
}

export const genres = ["Pop", "Rap", "Rock", "R&B", "Indie", "Folk", "Electronic", "Jazz"];
export const moods = ["Dreamy", "Happy", "Sad", "Romantic", "Energetic", "Calm"];
export const languages = ["English", "Urdu", "Hindi", "Punjabi", "Spanish", "French", "Arabic"];
export const vocals = ["Soft and airy", "Powerful", "Spoken word", "Harmonies", "Instrumental"];
export const tempos = ["Slow", "Mid-tempo", "Fast"];

export const ideas = [
  "The last train home after a summer apart",
  "Dancing in the kitchen during a power cut",
  "A voice note I recorded but never sent",
  "Getting lost in Lahore on a rainy evening",
  "The first sunrise in a city where nobody knows me",
];
