/* ==========================================================================
   THE DOCK — content
   --------------------------------------------------------------------------
   Everything that appears on the site lives in this file. Each entry becomes
   a creature in the lake:

     about        → the Golden Koi        (one)
     experiences  → salmon / trout / char (one fish per entry)
     readings     → anglerfish            (one per entry)
     projects     → pufferfish            (one per entry)
     thoughts     → jellyfish             (one per entry)
     contact      → message in a bottle   (one)
     resume       → the old boot          (one)
     secret       → the Moonfish — only surfaces at night (one, optional)

   Text fields accept a string or an array of strings (one per paragraph).
   Anything in [square brackets] is placeholder text, so replace it with your own.
   ========================================================================== */

window.SITE = {
  name: "Harry McGovern",
  tagline: "cast a line · catch a story",

  about: {
    title: "Hi, I'm Harry.",
    body: [
      "Welcome to the dock. Pull up a crate, mind the cat.",
      "[A couple of sentences about who you are, what you do, and what you care about. Keep it warm, as if you're talking to someone on the next dock over.]",
      "Everything here is a fish. Some are easy to catch, and one only comes out after dark."
    ],
    facts: [
      "Based in [City]",
      "Currently into [a thing you're obsessed with]",
      "Can't stop [a charming habit]"
    ]
  },

  experiences: [
    {
      role: "[Your Current Role]",
      org: "[Company Name]",
      when: "2024 — now",
      place: "[City / Remote]",
      body: "[One or two sentences on what you do here and why it matters.]",
      highlights: [
        "[Something you shipped, with a number if you have one]",
        "[Something you led or changed]"
      ],
      tags: ["[skill]", "[skill]", "[skill]"],
      link: ""
    },
    {
      role: "[Previous Role]",
      org: "[Company Name]",
      when: "2021 — 2024",
      place: "[City]",
      body: "[What you worked on and what you learned.]",
      highlights: ["[A highlight]", "[Another highlight]"],
      tags: ["[skill]", "[skill]"],
      link: ""
    },
    {
      role: "[Earlier Role / Internship]",
      org: "[Company or School]",
      when: "2019 — 2021",
      place: "[City]",
      body: "[Where it started.]",
      highlights: [],
      tags: ["[skill]"],
      link: ""
    }
  ],

  // status: "reading" | "read" | "re-reading" · rating: 0–5 (optional)
  readings: [
    {
      title: "The Old Man and the Sea",
      author: "Ernest Hemingway",
      status: "re-reading",
      rating: 5,
      note: "[Why this one stuck with you.]",
      link: ""
    },
    {
      title: "A River Runs Through It",
      author: "Norman Maclean",
      status: "read",
      rating: 5,
      note: "[A line you underlined, or what it changed for you.]",
      link: ""
    },
    {
      title: "[A book you're reading now]",
      author: "[Author]",
      status: "reading",
      rating: 0,
      note: "[First impressions.]",
      link: ""
    },
    {
      title: "[An essay or paper you love]",
      author: "[Author]",
      status: "read",
      rating: 4,
      note: "[Why you'd recommend it.]",
      link: ""
    }
  ],

  projects: [
    {
      name: "The Dock",
      summary: "This website. A quiet lake where everything is a fish.",
      body: "Hand-drawn pixel art in a single canvas: no libraries, no build step. The sky follows your local clock, and the old man is patient.",
      tags: ["canvas", "pixel art", "javascript"],
      links: [{ label: "Source", url: "" }]
    },
    {
      name: "[Project Name]",
      summary: "[One line on what it is.]",
      body: "[What problem it solves, how you built it, what you'd do differently.]",
      tags: ["[tech]", "[tech]"],
      links: [{ label: "Demo", url: "" }, { label: "Code", url: "" }]
    },
    {
      name: "[Another Project]",
      summary: "[One line on what it is.]",
      body: "[A little story about it.]",
      tags: ["[tech]"],
      links: []
    }
  ],

  thoughts: [
    {
      title: "[An idea you keep coming back to]",
      date: "2026",
      body: "[A short paragraph, or a teaser for a longer post.]",
      link: ""
    },
    {
      title: "[A note to self]",
      date: "2025",
      body: "[Something small but true.]",
      link: ""
    }
  ],

  contact: {
    note: "If you've read this far, we should talk. Bottles are slow; email is faster.",
    email: "you@example.com",
    links: [
      { label: "GitHub", url: "https://github.com/" },
      { label: "LinkedIn", url: "https://www.linkedin.com/" }
    ]
  },

  resume: {
    note: "You pulled up an old boot. Inside it, somehow perfectly dry: my résumé.",
    url: "resume.pdf"
  },

  secret: {
    title: "You found the Moonfish.",
    body: [
      "Only the patient ones see it. It comes up when the lake is dark and the lantern is lit.",
      "[Put something personal here: a fun fact, a hidden project, a song you love, a standing invitation.]"
    ]
  }
};
