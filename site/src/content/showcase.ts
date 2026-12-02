/*
 * The markets on the /v2 example, as the app's own cards show them: a real
 * demo photo (copied from the app's public/demo/thumbnails into
 * site/public/demo), the founder's initials, the card's short question and
 * "Startup · Founder". All of it is the app's fictional demo catalog
 * (src/modules/startups/demo/catalog.ts at the repository root).
 *
 * Per the owner, the website's words stay currency-neutral: the Demo label and
 * Yes/No, never prices, chances, volumes or trader counts (DECISIONS.md
 * 2026-10-20). Every market here is decided by someone other than the founder,
 * a prize's organizers, the FDA, Y Combinator or a prize jury (2026-10-21).
 */

export type ShowcaseCard = {
  key: string;
  /** In site/public/demo, 1280 × 720. */
  photo: string;
  alt: string;
  startup: string;
  founder: string;
  initials: string;
  /** The avatar's hue, as the app's founder faces use it. */
  hue: number;
  /** The card's title: the market's short question, or the video's title. */
  title: string;
  /** The catalog's full question, for the title attribute. */
  fullQuestion?: string;
  /** Who decides the answer. */
  judge?: string;
  duration: string;
  /** A line from the founder's video, shown as its subtitle. */
  caption?: string;
  rules?: { label: string; value: string }[];
  /** Daylight photos are toned down a little on black. */
  dim?: boolean;
};

export const NEXA: ShowcaseCard = {
  key: "nexa",
  photo: "/demo/nexa-robotics-2.webp",
  alt: "Noah Reed, smiling with his arms crossed, in a workshop with a teal robot arm behind him.",
  startup: "Nexa Robotics",
  founder: "Noah Reed",
  initials: "NR",
  hue: 25,
  title: "Will Nexa Robotics win the 2027\u00a0Open\u00a0Automation\u00a0Prize?",
  fullQuestion: "Will Nexa Robotics win the 2027 Open Automation Prize (a fictional independent robotics competition) by December 31, 2027?",
  judge: "The prize organizers",
  duration: "2:16",
  caption: "We’re entering the Open Automation Prize next year.",
  rules: [
    { label: "Yes if", value: "Named overall winner" },
    { label: "Decided by", value: "The prize organizers" },
    { label: "Closes", value: "Dec 31, 2027" },
  ],
};

export const PULSEWELL: ShowcaseCard = {
  key: "pulsewell",
  photo: "/demo/pulsewell-1.webp",
  alt: "Samuel Okoye in a white coat beside a heart monitor.",
  startup: "Pulsewell",
  founder: "Samuel Okoye",
  initials: "SO",
  hue: 15,
  title: "Will Pulsewell get FDA clearance by\u00a0end\u00a0of\u00a02027?",
  fullQuestion: "Will Pulsewell’s patch receive FDA 510(k) clearance by December 31, 2027?",
  judge: "the FDA",
  duration: "2:08",
};

export const LUMENLY: ShowcaseCard = {
  key: "lumenly",
  photo: "/demo/lumenly-2.webp",
  alt: "Ari Vale laughing and holding up a phone at a desk.",
  startup: "Lumenly",
  founder: "Ari Vale",
  initials: "AV",
  hue: 205,
  title: "Will Lumenly get into Y\u00a0Combinator by mid-2027?",
  fullQuestion: "Will Lumenly be accepted into a Y Combinator batch announced on or before June 30, 2027?",
  judge: "Y Combinator",
  duration: "1:02",
};

export const VERDANT: ShowcaseCard = {
  key: "verdant",
  photo: "/demo/verdant-grid-2.webp",
  alt: "Priya Raman in a green work jacket on a sunny street.",
  startup: "Verdant Grid",
  founder: "Priya Raman",
  initials: "PR",
  hue: 145,
  title: "Will Verdant Grid win the 2027 Gridshift\u00a0Prize?",
  fullQuestion: "Will Verdant Grid be named a winner of the 2027 Gridshift Climate Prize (a fictional independent prize) by December 31, 2027?",
  judge: "the Gridshift Prize jury",
  duration: "1:37",
  dim: true,
};

/** A founder's video on its own, without a market. */
export const PIXEL: ShowcaseCard = {
  key: "pixel",
  photo: "/demo/pixel-harbor-1.webp",
  alt: "Ravi Shah holding his phone toward the camera, showing his game.",
  startup: "Pixel Harbor",
  founder: "Ravi Shah",
  initials: "RS",
  hue: 190,
  title: "Tidepool launch trailer",
  duration: "1:10",
  caption: "I made a game where nothing is urgent.",
};
