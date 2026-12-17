/* ==========================================================================
   THE DOCK — content
   --------------------------------------------------------------------------
   Five fish, five sections:

     about       → Koi
     experience  → Salmon
     projects    → Pike
     readings    → Catfish
     contact     → Perch

   Text fields accept a string or an array of strings (one per paragraph).
   Anything in [square brackets] is placeholder text, so replace it with your own.
   ========================================================================== */

window.SITE = {
  name: "Harry McGovern",
  tagline: "cast a line, catch a story",

  about: {
    title: "Hi, I'm Harry.",
    body: [
      "[A few sentences about who you are, what you do, and what you care about. Write it the way you'd say it to someone on the next dock over.]",
      "There are five fish in this lake. Each one is a piece of me."
    ],
    facts: ["Based in [City]", "Currently into [something]", "Can't stop [a habit]"]
  },

  experience: {
    items: [
      { role: "[Current Role]", org: "[Company]", when: "2024 — now", note: "[One line on what you do and why it matters.]" },
      { role: "[Previous Role]", org: "[Company]", when: "2021 — 2024", note: "[What you built or changed.]" },
      { role: "[Earlier Role]", org: "[Company or School]", when: "2019 — 2021", note: "[Where it started.]" }
    ],
    resume: { label: "Full résumé", url: "resume.pdf" }
  },

  projects: {
    items: [
      { name: "The Dock", summary: "This website: a quiet lake, a patient fisherman, five fish.", url: "" },
      { name: "[Project]", summary: "[One line on what it is and why it exists.]", url: "" },
      { name: "[Project]", summary: "[One line on what it is and why it exists.]", url: "" }
    ]
  },

  readings: {
    items: [
      { title: "The Old Man and the Sea", author: "Ernest Hemingway", note: "[Why it stayed with you.]", url: "" },
      { title: "A River Runs Through It", author: "Norman Maclean", note: "[A line you underlined.]", url: "" },
      { title: "[Title]", author: "[Author]", note: "[Currently reading.]", url: "" }
    ]
  },

  contact: {
    note: "If you've read this far, we should talk.",
    email: "you@example.com",
    links: [
      { label: "GitHub", url: "https://github.com/harrymcgovern" },
      { label: "LinkedIn", url: "https://www.linkedin.com/" }
    ]
  }
};
