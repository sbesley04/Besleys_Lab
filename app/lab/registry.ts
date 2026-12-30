import { shareCard } from "../../lib/share.ts";

// Single source of truth for the experiments bench. The terminal's lab/ folder
// is built from this list, so adding a demo is a one-line change here plus a
// folder at app/lab/<slug>/.
//
// The same shape as app/games/registry.ts.
// `topic` is the demo's area of ML; `takeaway` is the one-line "what you'll
// learn" shown under the title.
export interface DemoMeta {
  slug: string;
  title: string;
  blurb: string;
  takeaway: string;
  topic: "optimization" | "models" | "networks" | "probability" | "language" | "rl";
}

export const demos: DemoMeta[] = [
  {
    slug: "markov-blog",
    title: "Markov Blog Machine",
    blurb: "It has read every post on this blog, and it writes new ones while you watch. Change a word and it goes on from there.",
    takeaway: "How much of writing is just conditional probability over the last few words.",
    topic: "language",
  },
  {
    slug: "gradient-descent",
    title: "Gradient Descent",
    blurb: "Drop a marble on a loss surface and watch it roll. Race SGD, momentum, and Adam.",
    takeaway: "Why the learning rate is the first knob you touch, and the first one that ruins a run.",
    topic: "optimization",
  },
  {
    slug: "lr-schedules",
    title: "Learning-Rate Schedules",
    blurb: "Constant, step decay, cosine, and warmup race each other. Draw one of your own and beat them.",
    takeaway: "Big steps early and small steps late, and why that only pays when the gradients are noisy.",
    topic: "optimization",
  },
  {
    slug: "k-means",
    title: "k-Means Clustering",
    blurb: "Scatter your own points, pick how many groups to look for, and step through it by hand.",
    takeaway: "How a good algorithm still lands in a bad answer when it starts in the wrong place.",
    topic: "models",
  },
  {
    slug: "svm",
    title: "SVM & the Kernel Trick",
    blurb: "Drag points around a margin, then bend the paper until a flat cut works.",
    takeaway: "Why the widest street between two classes is the safest, and how a kernel makes one exist.",
    topic: "models",
  },
  {
    slug: "regression",
    title: "Linear vs. Logistic",
    blurb: "Place points and watch the fit chase them. Give it too much bend and it fools itself.",
    takeaway: "The same machinery predicting a number versus predicting a probability.",
    topic: "models",
  },
  {
    slug: "xor-net",
    title: "A Net Learns XOR",
    blurb: "A small network trains in front of you, and every unit shows you what it's looking for.",
    takeaway: "The moment a hidden layer invents the feature that makes the problem easy.",
    topic: "networks",
  },
  {
    slug: "bayes",
    title: "Bayes' Theorem",
    blurb: "A rare disease, an accurate test, and a positive result. Guess first, then count the people.",
    takeaway: "Why a 99%-accurate test can still be wrong most of the time it says yes.",
    topic: "probability",
  },
  {
    slug: "q-learning",
    title: "Q-Learning Gridworld",
    blurb: "A robot learns to cross a room by falling in things. Rebuild the room and it learns again.",
    takeaway: "How a table of guesses turns random flailing into a plan, one reward at a time.",
    topic: "rl",
  },
];

/** A demo page's title, description, and share card. */
export function demoPage(slug: string) {
  const { title, blurb } = demos.find((d) => d.slug === slug)!;
  return { title, description: blurb, openGraph: shareCard("lab", slug, title) };
}
