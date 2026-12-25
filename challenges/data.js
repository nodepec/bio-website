// Story, clues and hints preserved from the original case files.
export const cases = [
  {
    "id": "mission-log",
    "number": 1,
    "title": "Mission Log",
    "subtitle": "A building name. A locked letter. A final dump.",
    "status": "open",
    "chapters": [
      {
        "id": "the-brief",
        "number": 1,
        "title": "The Brief",
        "kicker": "Chapter 1",
        "body": "<p>\r\n              An urgent note lands on your desk: a cyber criminal is on the move,\r\n              leaving faint digital footprints. Your task is to follow those tracks\r\n              and shut them down. The suspect has a habit of hiding keys inside the\r\n              names of buildings—an odd quirk, but it’s helped investigators before.\r\n            </p>",
        "hints": []
      },
      {
        "id": "ping-from-the-field",
        "number": 2,
        "title": "Ping from the Field",
        "kicker": "Chapter 2 – Coordinates",
        "body": "<p>\r\n              A suspicious device lights up somewhere in <em>[REDACTED]</em>. Its\r\n              trace yields precise mapping data:\r\n            </p>\r\n            <pre>\r\n51.4492441, -2.5872027, 3a, 7y, 279.97h, 92.54t\r\n            </pre>\r\n            \r\n\r\n            <p>\r\n              You swivel to the big screen, punch in the numbers, and let the map\r\n              settle. If the suspect is using building names as keys, then\r\n              identifying the exact building could unlock the next stage.\r\n            </p>",
        "hints": [
          "Those numbers resemble map coordinates with camera parameters.",
          "Latitude/longitude first; heading/tilt follow.",
          "The building name you land on may be useful later."
        ]
      },
      {
        "id": "whispers-on-the-wire",
        "number": 3,
        "title": "Whispers on the Wire",
        "kicker": "Chapter 3 – Intercepts",
        "body": "<p>Two short bursts arrive over a noisy channel:</p>\r\n            <blockquote>“That intersection has its cynpr”</blockquote>\r\n            \r\n\r\n            <blockquote>“E96 DEC66E G:6H 96C6 :D 8C62E”</blockquote>\r\n            <p>\r\n              Different ciphers, same mouth. The first line hints at a place hidden\r\n              inside a word; the second arrives in mechanical glyphs that look like\r\n              a substitution waiting to be tamed.\r\n            </p>",
        "hints": [
          "The word “cynpr” is a clue—apply a common alphabet rotation.",
          "Try ROT13 on the whole sentence.",
          "Then tackle the second line; it uses a different scheme."
        ]
      },
      {
        "id": "the-locked-letter",
        "number": 4,
        "title": "The Locked Letter",
        "kicker": "Chapter 4 – Encrypted Note",
        "body": "<p>\r\n              A longer message appears—clearly encrypted—and rumored to require a\r\n              key derived from that building’s name:\r\n            </p>\r\n            <pre>\r\nX hybjk hp hsowps igznaop dfr grrfpipizy bptjssg kh ooxpisipk bcix ioopgy\r\nIX YIT8 reoo xlzp swvt mfnn pszcp Ccri Pv Vwlwps\r\n            </pre>\r\n            \r\n\r\n            <p>\r\n              Your pen hovers. If the location is the key, then the door this text\r\n              guards might finally swing open.\r\n            </p>",
        "hints": [
          "This looks like a polyalphabetic cipher.",
          "Consider using the building name (no spaces) as a repeating key.",
          "Classic Vigenère workflow will restore the message."
        ]
      },
      {
        "id": "open-source-shadows",
        "number": 5,
        "title": "Open Source Shadows",
        "kicker": "Chapter 5 – Lead",
        "body": "<p>\r\n              Word on the street: the suspect’s public profile leaks secrets.\r\n              Another investigator slides you a link: a GitHub account that might\r\n              be more than it appears.\r\n            </p>\r\n            <p>https://github.com/nodepec</p>\r\n            <p>\r\n              If there’s a key anywhere, it could be buried in commits, releases, or\r\n              a cheeky profile README.\r\n            </p>",
        "hints": [
          "Scan profile README and pinned repos for odd strings or base64-like blobs.",
          "Check commit messages/tags for acrostics or aligned dates.",
          "A subtle keyword may be hidden in plain sight."
        ]
      },
      {
        "id": "the-meeting-spot",
        "number": 6,
        "title": "The Meeting Spot",
        "kicker": "Chapter 6 – Rendezvous",
        "body": "<p>\r\n              Another intercept fires in, this time with two parts—one looks like a\r\n              simple letter-twist, the other reeks of hexadecimal character codes:\r\n            </p>\r\n            <blockquote>\r\n              “uryyb jr fubhyq zrrg ng gur zrrgvat fcbg 12 jr pna gnyx zber jura jr\r\n              trg gurer”\r\n            </blockquote>\r\n            \r\n\r\n            <blockquote>\r\n              79 65 73 20 69 20 73 61 69 64 20 54 68 65 20 4d 65 65 74 69 6e 67 20\r\n              53 70 6f 74 20 31 32\r\n            </blockquote>\r\n            <p>\r\n              The message suggests a time and place—once decoded, it might reveal a\r\n              rendezvous that narrows the net.\r\n            </p>",
        "hints": [
          "One line uses the same rotation you saw earlier.",
          "The numeric pairs are hexadecimal ASCII.",
          "Decode both, then combine to get time + location."
        ]
      },
      {
        "id": "the-final-dump",
        "number": 7,
        "title": "The Final Dump",
        "kicker": "Chapter 7 – Last Chance",
        "body": "<p>Then comes a vast string—dense, unforgiving, and final.</p>\r\n            <pre>\r\n76b16e99f83621692d2785aff46e7ef78ca3b75ad0f46ff531a956fe1b6edf10f9200b8c991059a12625647b84ead9b334edf72f5725ff83a7833efcdc454e429c521ff21173f50eec9e38899ad4a0772d6881dde72f5d87b43ca1906135ce8513d5302bfc6fc821a08688f55745ccd2e9c2f376a33e8cb7afa49d0842ff5051ffba3e8c23f78908238b59515f497aea7b1ad0f1335e52061a6f70deb76c1759af5aae95e3d7312179f827430f446c17c17cf1745b7c1c6418e826a48fda93ec899738f9cfa09caea597769b929ff274\r\n            </pre>\r\n            \r\n\r\n            <p>\r\n              You square your shoulders. If everything before was the trail, this is\r\n              the vault. Crack it, and the chase may finally end.\r\n            </p>",
        "hints": [
          "The character set suggests hex-encoded data rather than plain text.",
          "Test whether it’s a digest (e.g., SHA-256) or ciphertext requiring a key.",
          "Try interpreting as bytes; look for file signature clues."
        ]
      },
      {
        "id": "next-steps",
        "number": 8,
        "title": "Next Steps",
        "kicker": "Epilogue",
        "body": "<ol>\r\n              <li>Identify the exact building from the coordinates.</li>\r\n              <li>Use that name as a candidate key for the longer note.</li>\r\n              <li>Comb the GitHub profile for any embedded keys or hints.</li>\r\n              <li>Decode the meeting message and cross-check the time and spot.</li>\r\n              <li>Analyze the final dump (hash? ciphertext? file fragment?).</li>\r\n            </ol>\r\n            <p>\r\n              Everything you need is in these chapters—the puzzle is now a path.\r\n            </p>",
        "hints": []
      }
    ]
  },
  {
    "id": "accomplices",
    "number": 2,
    "title": "The Accomplices",
    "subtitle": "Seven fragments. One rendezvous to piece together.",
    "status": "open",
    "chapters": [
      {
        "id": "dead-drop-debrief",
        "number": 1,
        "title": "Dead Drop Debrief",
        "kicker": "Chapter 1",
        "body": "<p>\r\n  A burner SIM turns up under the false bottom of a cracked phone case—\r\n  four microtexts cached in a forgotten notes app, timestamps jittering as if\r\n  backfilled. Whoever owned it moved fast and cleaned faster.\r\n</p>\r\n<p>\r\n  On the drive back to the van, you scroll the fragments. Each looks ordinary\r\n  until you see the seams: spacing that doesn’t add up, symbols where words\r\n  should be, a rhythm that feels mechanical rather than human.\r\n</p>\r\n<blockquote>\r\n  You’ve seen this before—different city, same engineer. They layer simple tricks\r\n  so the whole looks complicated. Pull one thread, then another.\r\n</blockquote>\r\n<p>\r\n  The board in the back of the van waits—pins, string, and a square of empty cork\r\n  reserved for the <em>rendezvous</em>. Solve each fragment; make the board sing.\r\n</p>",
        "hints": []
      },
      {
        "id": "ops-channel-night-shift",
        "number": 2,
        "title": "Ops Channel — Night Shift",
        "kicker": "Interlude",
        "body": "<p>\r\n              Excerpts from the encrypted ops chat, recovered post-incident.\r\n            </p>\r\n            <pre>\r\n[22:07] SCOUT-4: handoff missed; decoys peeled to river road.\r\n[22:08] COORD-1: eyes up; chatter says \"same pattern again\".\r\n[22:10] SCOUT-4: they left a packet in a phone case — four shards.\r\n[22:12] COORD-1: paste all fragments to case board. order unknown.\r\n            </pre>\r\n            <p>\r\n              The phrasing “same pattern again” becomes important once the fragments start to click.\r\n            </p>",
        "hints": []
      },
      {
        "id": "fragment-a",
        "number": 3,
        "title": "Fragment A",
        "kicker": "Chapter 2 – Fragment",
        "body": "<p>An intercepted chatter arrives—scrambled but rhythmic.</p>\r\n        <blockquote>ERERN ESDDO TIO</blockquote>",
        "hints": [
          "Letters seem to follow a zigzag path.",
          "Try a rail fence arrangement.",
          "Three rails should untangle it."
        ]
      },
      {
        "id": "fragment-b",
        "number": 4,
        "title": "Fragment B",
        "kicker": "Chapter 3 – Fragment",
        "body": "<p>Another scrap is just bytes—cryptic at first glance.</p>\r\n        <blockquote>\r\n          37 32 20 68 6f 75 72 73 20 61 66 74 65 72 20 73 75 6e 73 65 74\r\n        </blockquote>",
        "hints": [
          "These are hexadecimal pairs.",
          "Convert each to ASCII.",
          "You’ll reveal a time window."
        ]
      },
      {
        "id": "drone-feed-warehouse-row",
        "number": 5,
        "title": "Drone Feed — Warehouse Row",
        "kicker": "Interlude",
        "body": "<p>\r\n    The drone sweeps the canal-side loading bays. Thermals bloom, fade, and move in pairs.\r\n    On three doors, a slogan repeats with slight differences — like someone stenciled,\r\n    wiped, then re-stenciled in a hurry.\r\n  </p>\r\n  <blockquote>\r\n    The paint traces form a rhythm, as if words are sliding along a scale.\r\n  </blockquote>\r\n  <p>\r\n    On a nearby wall, chalk lines mark times in broad blocks — a crude “window” schedule.\r\n  </p>",
        "hints": []
      },
      {
        "id": "fragment-c",
        "number": 6,
        "title": "Fragment C",
        "kicker": "Chapter 4 – Fragment",
        "body": "<p>A memo app holds this ciphertext.</p>\r\n        <blockquote>RB EMXZBV</blockquote>",
        "hints": [
          "This is a polyalphabetic cipher.",
          "Think Vigenère.",
          "The key is hidden in another fragment."
        ]
      },
      {
        "id": "fragment-d",
        "number": 7,
        "title": "Fragment D",
        "kicker": "Chapter 5 – Fragment",
        "body": "<p>A sticky note shows index triplets.</p>\r\n        <blockquote>RZDUEVESNO</blockquote>",
        "hints": [
          "The layout wants a grid.",
          "Try a <em>columnar transposition</em>.",
          "Use the <strong>first word</strong> of Fragment A’s directive as the key."
        ]
      },
      {
        "id": "fragment-e",
        "number": 8,
        "title": "Fragment E",
        "kicker": "Chapter 6 – Fragment",
        "body": "<p>Street cam overlays reveal slogans spray-painted on walls.</p>\r\n        <blockquote>\r\n          UL FD IKRQW LQ SODFH | VM GE JLRYXW MQ TQDG | WK HF HKQXV RP ROCF\r\n        </blockquote>",
        "hints": [
          "Simple shift cipher.",
          "Classic Caesar shift.",
          "Look for the word SAFEHOUSE to align it."
        ]
      },
      {
        "id": "fragment-f",
        "number": 9,
        "title": "Fragment F",
        "kicker": "Chapter 7 – Fragment",
        "body": "<p>A maintenance bulletin pinned to the board reads:</p>\r\n        <blockquote>\r\n          <span class=\"line\">Service trucks occasionally park where lanes narrow.</span>\r\n          <span class=\"line\">All crews must log arrivals on entry—safety first.</span>\r\n          <span class=\"line\">Forklifts operate near containers without escort.</span>\r\n          <span class=\"line\">Every dock light must remain functional after dusk.</span>\r\n          <span class=\"line\">Hatches and roll-ups are to be secured nightly.</span>\r\n        </blockquote>",
        "hints": [
          "Check the first letters.",
          "Read vertically for a hidden word.",
          "It’s an acrostic."
        ]
      },
      {
        "id": "stakeout-field-notes",
        "number": 10,
        "title": "Stakeout — Field Notes",
        "kicker": "Interlude",
        "body": "<p>\r\n    Rain crawls across the windshield. The district slows. You underline two items in your notebook:\r\n    <em>the feature</em> you keep circling on the map and the <em>area name</em> lifted from that\r\n    too-neat notice board.\r\n  </p>\r\n  <p>\r\n    A forklift squeals in the distance. Somewhere a roll-up door stutters, then claps shut.\r\n  </p>",
        "hints": []
      },
      {
        "id": "fragment-g",
        "number": 11,
        "title": "Fragment G",
        "kicker": "Chapter 8 – Fragment",
        "body": "<p>Another memo appears with strange symbols.</p>\r\n        <blockquote>NZ PUK QW&amp;K RZKAVP QZ OL XQIX</blockquote>",
        "hints": [
          "Again polyalphabetic.",
          "Yes, Vigenère.",
          "Key comes from the directive in Fragment A."
        ]
      },
      {
        "id": "case-board-string-map",
        "number": 12,
        "title": "Case Board — String Map",
        "kicker": "Interlude",
        "body": "<p>\r\n    The board is a mess of yarn: <strong>directive</strong> on one side, a blocky\r\n    <strong>time window</strong> below, a scrawled <strong>instruction</strong> in the corner,\r\n    and two labels — <strong>feature</strong> and <strong>area</strong> — pinned to the map margin.\r\n  </p>\r\n  <p>\r\n    Put them in the order that makes operational sense; the rest should snap into place.\r\n  </p>",
        "hints": []
      },
      {
        "id": "cross-solve-the-rendezvous",
        "number": 13,
        "title": "Cross-Solve: The Rendezvous",
        "kicker": "Chapter 9 – Assembly",
        "body": "<p>\r\n          Combine the decoded fragments into a single instruction string. The correct\r\n          sequence will unlock the accomplices’ meeting spot.\r\n        </p>\r\n      \r\n<div>\r\n  <p>\r\n    Pins and string crisscross the board while the ops clock ticks down.\r\n    Radio chatter filters through your earpiece—forklifts squeal, boots splash\r\n    through shallow puddles, a gate clanks open somewhere to the east.\r\n  </p>\r\n  <p>\r\n    You finger-trace the line again: <em>directive</em> first, because someone\r\n    has to <em>do</em> something; the <em>window</em> next, because timing is\r\n    everything; the <em>instruction</em> follows—practical, terse, inevitable.\r\n    Then the map pins: <em>feature</em> and <em>area</em>—two nouns that describe\r\n    the only meet spot that makes sense in this district.\r\n  </p>\r\n  <blockquote>\r\n    “Make it sing,” your partner mutters—slang for “make the pieces lock.”\r\n  </blockquote>\r\n  <p>\r\n    When the words sit in the right order, your stomach knows before your brain does.\r\n    It reads like something a real crew would write in a hurry.\r\n  </p>\r\n</div>",
        "hints": []
      },
      {
        "id": "meta-puzzle-door-panel",
        "number": 14,
        "title": "Meta-Puzzle: Door Panel",
        "kicker": "Chapter 10 – Final Gate",
        "body": "<p>\r\n          Input format: <code>[Directive]|[HH:MM within window]|[Instruction]|[Feature]|[Area]</code>.\r\n        </p>\r\n      \r\n<div>\r\n  <p>\r\n    The keypad plate is pitted and scuffed. A flaking sticker warns about\r\n    “tamper alarms.” A faint whirr spools up behind the door—compressors,\r\n    maybe a refrigerated room, maybe just old machinery pretending to matter.\r\n  </p>\r\n  <p>\r\n    You rehearse the sequence once more under your breath. Your watch vibrates:\r\n    thirty-seven minutes left in the window. Somewhere above, rain hisses on\r\n    corrugated iron.\r\n  </p>\r\n  <p>\r\n    The last key clicks different—deeper, with confidence. A relay trips.\r\n    Bolts retract in a staggered rhythm. The door breathes out.\r\n  </p>\r\n</div>",
        "hints": []
      },
      {
        "id": "final-transmission",
        "number": 15,
        "title": "Final Transmission",
        "kicker": "Epilogue",
        "body": "<p>A last ping on the network confirms movement near the location.</p>",
        "hints": []
      },
      {
        "id": "teaser-challenge-3-the-handler",
        "number": 16,
        "title": "Teaser — Challenge 3: The Handler",
        "kicker": "Next Case",
        "body": "<p>\r\n    Inside, a ledger stitched with grease pencil marks and initials. Whole pages\r\n    reference a figure only called <em>the Handler</em>—someone who never shows\r\n    up on cameras but signs every order with a single symbol.\r\n  </p>\r\n  <blockquote>\r\n    Four arcs forming a broken circle. The fifth is always scratched out.\r\n  </blockquote>\r\n  <p>\r\n    Tucked in the back: a warped voicemail chip and a receipt for bulk\r\n    “acetate overlays.” The spectrogram on your tablet blooms with odd\r\n    harmonics, as if the spoken words were braided with something else.\r\n  </p>\r\n  <p>\r\n    The ledger’s last line is a date—three days from now—and a place name you\r\n    don’t recognize. The symbol appears again in the margin, darker this time.\r\n  </p>\r\n  <p>\r\n    Brief your team. The next pattern won’t be written on walls.\r\n  </p>",
        "hints": []
      }
    ]
  },
  {
    "id": "handler",
    "number": 3,
    "title": "The Handler",
    "subtitle": "Four arcs. A missing fifth. The next case is still being written.",
    "status": "preview",
    "chapters": [
      {
        "id": "briefing",
        "number": 1,
        "title": "Briefing",
        "kicker": "Coming Soon",
        "body": "<p>\r\n          You recovered a ledger referencing someone known only as <em>the Handler</em>.\r\n          Orders are signed with a single emblem: four arcs forming a broken circle; the\r\n          fifth is scratched out.\r\n        </p>",
        "hints": []
      },
      {
        "id": "symbol-motif",
        "number": 2,
        "title": "Symbol Motif",
        "kicker": "Clue",
        "body": "<blockquote>\r\n          Four arcs forming a broken circle. The fifth is always scratched out.\r\n        </blockquote>\r\n        <p>\r\n          The emblem appears near dates, shipments, and short voice notes. Its purpose\r\n          is unclear—for now.\r\n        </p>",
        "hints": []
      },
      {
        "id": "status",
        "number": 3,
        "title": "Status",
        "kicker": "Work in Progress",
        "body": "<p>\r\n          The next cipher trail is being assembled. This page will update with the first\r\n          puzzle set and a fresh briefing.\r\n        </p>\r\n        <p>\r\n          In the meantime, keep your notes from Challenges 1 &amp; 2—you’ll need them.\r\n        </p>",
        "hints": []
      }
    ]
  }
];
