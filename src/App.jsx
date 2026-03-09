import { useState, useMemo } from "react";

// ── Tone Definitions ──────────────────────────────────────────────────────────
const TONES = [
  { id: "professional", label: "Professional", icon: "💼", color: "#1e40af", desc: "Polished, credible, business-ready"    },
  { id: "casual",       label: "Casual",       icon: "😎", color: "#0891b2", desc: "Relaxed, conversational, everyday"     },
  { id: "friendly",     label: "Friendly",     icon: "😊", color: "#16a34a", desc: "Warm, approachable, encouraging"       },
  { id: "bold",         label: "Bold",         icon: "⚡", color: "#dc2626", desc: "Confident, punchy, commanding"         },
  { id: "empathetic",   label: "Empathetic",   icon: "💙", color: "#7c3aed", desc: "Understanding, caring, supportive"     },
  { id: "persuasive",   label: "Persuasive",   icon: "🎯", color: "#d97706", desc: "Compelling, action-driving, convincing" },
  { id: "formal",       label: "Formal",       icon: "📜", color: "#374151", desc: "Academic, structured, authoritative"   },
  { id: "direct",       label: "Direct",       icon: "➡️", color: "#b45309", desc: "No fluff, concise, straight to point"  },
];

// ── Word Swap Maps ────────────────────────────────────────────────────────────
const CONTRACTIONS_EXPAND = [
  ["i'm",    "I am"],   ["you're", "you are"], ["we're",  "we are"],
  ["they're","they are"],["it's",  "it is"],   ["that's", "that is"],
  ["don't",  "do not"], ["won't",  "will not"],["can't",  "cannot"],
  ["isn't",  "is not"], ["aren't", "are not"], ["wasn't", "was not"],
  ["didn't", "did not"],["doesn't","does not"],["hadn't", "had not"],
  ["hasn't", "has not"],["haven't","have not"],["wouldn't","would not"],
  ["couldn't","could not"],["shouldn't","should not"],["i've","I have"],
  ["you've", "you have"],["we've", "we have"], ["i'd",   "I would"],
  ["you'd",  "you would"],["we'd", "we would"],["i'll",  "I will"],
  ["you'll", "you will"],["we'll", "we will"], ["let's", "let us"],
];

const CONTRACTIONS_COLLAPSE = CONTRACTIONS_EXPAND.map(([a, b]) => [b.toLowerCase(), a]);

// Casual → conversational swaps
const CASUAL_SWAPS = [
  ["however",       "but"],        ["therefore",     "so"],
  ["furthermore",   "also"],       ["consequently",  "as a result"],
  ["nevertheless",  "still"],      ["regarding",     "about"],
  ["endeavour",     "try"],        ["commence",      "start"],
  ["terminate",     "end"],        ["utilise",       "use"],
  ["utilize",       "use"],        ["obtain",        "get"],
  ["purchase",      "buy"],        ["assist",        "help"],
  ["request",       "ask for"],    ["require",       "need"],
  ["demonstrate",   "show"],       ["indicate",      "show"],
  ["provide",       "give"],       ["receive",       "get"],
  ["sufficient",    "enough"],     ["numerous",      "many"],
  ["approximately", "around"],     ["currently",     "right now"],
  ["facilitate",    "help"],       ["implement",     "do"],
  ["leverage",      "use"],        ["prior to",      "before"],
  ["in order to",   "to"],         ["due to the fact that", "because"],
  ["at this point in time",        "now"],
];

// Formal / professional swaps (casual → formal)
const FORMAL_SWAPS = CASUAL_SWAPS.map(([a, b]) => [b.toLowerCase(), a]);

// Filler phrases injected per tone
const OPENERS = {
  professional: ["Please be advised that ", "I wanted to bring to your attention that ", "For your consideration, ", "It is worth noting that "],
  casual:       ["So, ", "Hey, just so you know — ", "Quick heads up: ", "Honestly, "],
  friendly:     ["Great news! ", "Just wanted to share — ", "Hope this helps! ", "Here's something exciting: "],
  bold:         ["Here's the truth: ", "Let's be clear: ", "This is important: ", "No sugarcoating: "],
  empathetic:   ["I understand that ", "It makes sense that ", "I hear you — ", "It's completely valid that "],
  persuasive:   ["Imagine if ", "Here's what most people miss: ", "The data is clear: ", "This is your moment to "],
  formal:       ["It is hereby noted that ", "As per our records, ", "In accordance with ", "It is to be understood that "],
  direct:       ["", "", "", ""],
};

const CLOSERS = {
  professional: [" Please let me know if you have any questions.", " I look forward to your feedback.", " Thank you for your time and consideration."],
  casual:       [" Let me know what you think!", " Hope that makes sense!", " Hit me up if you need anything!"],
  friendly:     [" Can't wait to hear what you think! 😊", " You've got this!", " Let me know how I can help!"],
  bold:         [" Make it happen.", " The time is now.", " Don't wait."],
  empathetic:   [" I'm here if you need support.", " Take your time with this.", " Know that you're not alone in this."],
  persuasive:   [" Don't miss this opportunity.", " Act now before it's too late.", " The results speak for themselves."],
  formal:       [" Kindly acknowledge receipt of this communication.", " Your prompt attention to this matter is appreciated.", " We await your earliest response."],
  direct:       [" That's it.", " Simple.", ""],
};

// ── Punctuation adjustments per tone ─────────────────────────────────────────
function adjustPunctuation(text, tone) {
  let t = text;
  if (tone === "bold" || tone === "friendly") {
    // Add emphasis — upgrade periods at end of short punchy sentences
    t = t.replace(/([A-Z][^.!?]{5,30})\./g, (m, s) =>
      s.split(" ").length <= 5 ? s + "!" : m
    );
  }
  if (tone === "direct") {
    // Strip exclamation marks, replace with periods
    t = t.replace(/!/g, ".");
    // Strip filler words
    ["just", "really", "very", "quite", "honestly", "basically", "literally",
     "actually", "totally", "absolutely", "definitely", "certainly", "perhaps",
     "maybe", "kind of", "sort of"].forEach(w => {
      t = t.replace(new RegExp(`\\b${w}\\b`, "gi"), "").replace(/\s{2,}/g, " ");
    });
  }
  if (tone === "formal") {
    t = t.replace(/!/g, ".");
    t = t.replace(/\.\.\./g, ".");
  }
  return t.trim();
}

// ── Core Rewrite Engine ───────────────────────────────────────────────────────
function rewriteTone(text, tone) {
  if (!text.trim()) return "";

  // Split into sentences for per-sentence processing
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map(s => s.trim())
    .filter(Boolean);

  const processed = sentences.map((sentence, idx) => {
    let s = sentence;

    // 1. Contraction handling
    if (tone === "formal" || tone === "professional") {
      CONTRACTIONS_EXPAND.forEach(([short, long]) => {
        s = s.replace(new RegExp(`\\b${short}\\b`, "gi"), long);
      });
    }
    if (tone === "casual" || tone === "friendly") {
      CONTRACTIONS_COLLAPSE.forEach(([long, short]) => {
        s = s.replace(new RegExp(`\\b${long}\\b`, "gi"), short);
      });
    }

    // 2. Word swaps
    if (["casual", "friendly", "direct", "bold"].includes(tone)) {
      CASUAL_SWAPS.forEach(([formal, casual]) => {
        s = s.replace(new RegExp(`\\b${formal}\\b`, "gi"), casual);
      });
    }
    if (["formal", "professional"].includes(tone)) {
      FORMAL_SWAPS.forEach(([casual, formal]) => {
        s = s.replace(new RegExp(`\\b${casual}\\b`, "gi"), formal);
      });
    }

    // 3. Empathetic softeners
    if (tone === "empathetic") {
      s = s.replace(/\byou (must|need to|have to|should)\b/gi, "you might want to");
      s = s.replace(/\bfailed\b/gi, "struggled");
      s = s.replace(/\bwrong\b/gi, "off track");
      s = s.replace(/\bmistake\b/gi, "learning moment");
      s = s.replace(/\bproblem\b/gi, "challenge");
    }

    // 4. Persuasive power words
    if (tone === "persuasive") {
      s = s.replace(/\bgood\b/gi, "powerful");
      s = s.replace(/\bnice\b/gi, "remarkable");
      s = s.replace(/\bhelp\b/gi, "transform");
      s = s.replace(/\bchange\b/gi, "revolutionize");
      s = s.replace(/\bimprove\b/gi, "dramatically improve");
      s = s.replace(/\bget\b/gi, "achieve");
    }

    // 5. Bold power words
    if (tone === "bold") {
      s = s.replace(/\bI think\b/gi, "I know");
      s = s.replace(/\bI believe\b/gi, "I'm certain");
      s = s.replace(/\bmaybe\b/gi, "");
      s = s.replace(/\bperhaps\b/gi, "");
      s = s.replace(/\bpossibly\b/gi, "");
      s = s.replace(/\bgood\b/gi, "exceptional");
      s = s.replace(/\bimportant\b/gi, "critical");
      s = s.replace(/\s{2,}/g, " ");
    }

    // 6. Punctuation
    s = adjustPunctuation(s, tone);

    // 7. Add opener to first sentence only
    if (idx === 0) {
      const openers = OPENERS[tone];
      const opener  = openers[(text.length + tone.length) % openers.length];
      if (opener && !s.startsWith(opener.trim())) {
        // Only prepend if sentence doesn't already start with opener-like phrase
        const firstWord = s.split(" ")[0].toLowerCase();
        const skipWords = ["i", "we", "the", "this", "here", "let", "as", "in", "it", "please", "great", "hope", "just", "so", "hey", "imagine"];
        if (!skipWords.includes(firstWord) && opener.trim()) {
          s = opener + s.charAt(0).toLowerCase() + s.slice(1);
        }
      }
    }

    // 8. Add closer to last sentence only
    if (idx === sentences.length - 1 && sentences.length >= 2) {
      const closers = CLOSERS[tone];
      const closer  = closers[(text.length) % closers.length];
      if (closer && !s.endsWith(closer.trim())) {
        s = s.replace(/[.!?]$/, "") + closer;
      }
    }

    return s;
  });

  return processed.join(" ").replace(/\s{2,}/g, " ").trim();
}

// ── Diff Highlighter ─────────────────────────────────────────────────────────
function countChanges(original, rewritten) {
  const origWords  = original.trim().split(/\s+/).length;
  const newWords   = rewritten.trim().split(/\s+/).length;
  const origChars  = original.length;
  const newChars   = rewritten.length;
  const diff       = Math.abs(origWords - newWords);
  const pct        = origWords > 0 ? Math.round((diff / origWords) * 100) : 0;
  return { origWords, newWords, origChars, newChars, pct };
}

// ── Sample texts per use case ─────────────────────────────────────────────────
const SAMPLES = [
  {
    label: "Email",
    icon: "📧",
    text: "I wanted to let you know that we can't make the meeting tomorrow. We've had some issues come up and don't have enough time to prepare. Can we move it to next week? Let me know what works for you.",
  },
  {
    label: "Feedback",
    icon: "💬",
    text: "The design you submitted isn't quite right. There are a lot of problems with the layout and the colours don't work. I think you need to start over and try a different approach.",
  },
  {
    label: "Pitch",
    icon: "🚀",
    text: "Our product helps people save time. It's a tool that automates tasks that people do every day. We think it can help businesses work better and make more money.",
  },
  {
    label: "Announcement",
    icon: "📢",
    text: "We're launching a new feature next week. Users will be able to do more things with the app. We've been working on it for a long time and we think people will like it.",
  },
];

// ── Main ──────────────────────────────────────────────────────────────────────
export default function ToneRewriter() {
  const [input,    setInput]    = useState(SAMPLES[0].text);
  const [fromTone, setFromTone] = useState("casual");
  const [toTone,   setToTone]   = useState("professional");
  const [copied,   setCopied]   = useState(false);

  const output = useMemo(() => rewriteTone(input, toTone), [input, toTone]);
  const stats  = useMemo(() => countChanges(input, output), [input, output]);

  const copy = () => {
    navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const swap = () => {
    const tmp = fromTone;
    setFromTone(toTone);
    setToTone(tmp);
    setInput(output);
  };

  const toToneObj   = TONES.find(t => t.id === toTone);
  const fromToneObj = TONES.find(t => t.id === fromTone);

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,700;0,900;1,700&family=DM+Sans:wght@400;500;600;700;800&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        body { margin: 0; background: #fafaf8; }
        button, textarea, select { font-family: inherit; cursor: pointer; }
        textarea { resize: none; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-thumb { background: #e5e5e0; border-radius: 2px; }
        textarea::placeholder { color: #c7c7c0; }
        select option { background: #fff; color: #1a1a1a; }
        @keyframes fadeIn  { from{opacity:0;transform:translateY(6px)} to{opacity:1;transform:translateY(0)} }
        @keyframes shimmer { from{opacity:0.6} to{opacity:1} }
        .fade-in  { animation: fadeIn  0.25s ease forwards; }
        .shimmer  { animation: shimmer 0.3s ease; }
      `}</style>

      <div style={{ minHeight: "100vh", background: "#fafaf8", fontFamily: "'DM Sans', sans-serif" }}>

        {/* ── Nav ── */}
        <nav style={{ background: "#fff", borderBottom: "1.5px solid #f0f0eb", padding: "0 32px", height: 58, display: "flex", alignItems: "center", justifyContent: "space-between", position: "sticky", top: 0, zIndex: 100, boxShadow: "0 1px 0 #f0f0eb" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 32, height: 32, borderRadius: 10, background: "linear-gradient(135deg, #be123c, #e11d48)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>✍️</div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 900, color: "#1a1a1a", letterSpacing: "-0.5px", fontFamily: "'Playfair Display', serif" }}>ToneShift</div>
              <div style={{ fontSize: 9, color: "#e11d48", letterSpacing: "2.5px", textTransform: "uppercase", marginTop: -2 }}>Tone Rewriter</div>
            </div>
            <span style={{ fontSize: 10, color: "#e11d48", background: "#e11d4812", border: "1px solid #e11d4825", padding: "2px 8px", borderRadius: 20, fontWeight: 700, letterSpacing: "1px" }}>DAY 14</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {output && (
              <div style={{ fontSize: 11, color: "#9ca3af", fontWeight: 600 }}>
                {stats.origWords}w → {stats.newWords}w
              </div>
            )}
            <button onClick={copy} disabled={!output} style={{
              padding: "7px 18px", borderRadius: 10, border: "none",
              background: copied ? "#16a34a" : "#e11d48",
              color: "#fff", fontSize: 12, fontWeight: 700,
              cursor: output ? "pointer" : "not-allowed",
              transition: "all 0.2s",
            }}>
              {copied ? "✓ Copied!" : "↗ Copy Result"}
            </button>
          </div>
        </nav>

        {/* ── Hero ── */}
        <div style={{ textAlign: "center", padding: "32px 24px 20px", background: "linear-gradient(180deg, #fff 0%, #fafaf8 100%)", borderBottom: "1px solid #f0f0eb" }}>
          <div style={{ fontSize: 36, fontWeight: 900, color: "#1a1a1a", fontFamily: "'Playfair Display', serif", letterSpacing: "-1px", lineHeight: 1.2, marginBottom: 8 }}>
            Same words.<br />
            <em style={{ color: "#e11d48" }}>Completely different tone.</em>
          </div>
          <div style={{ fontSize: 13, color: "#6b7280", maxWidth: 420, margin: "0 auto" }}>
            Paste any text and rewrite it in 8 different tones instantly. No AI, no API — pure rule-based language engine.
          </div>
        </div>

        <div style={{ maxWidth: 1180, margin: "0 auto", padding: "24px 24px 0" }}>

          {/* ── Sample Texts ── */}
          <div style={{ display: "flex", gap: 8, marginBottom: 18, flexWrap: "wrap", alignItems: "center" }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: "#9ca3af", letterSpacing: "1px", textTransform: "uppercase" }}>Try a sample:</span>
            {SAMPLES.map(s => (
              <button key={s.label} onClick={() => setInput(s.text)} style={{
                padding: "5px 13px", borderRadius: 20,
                border: "1.5px solid #f0f0eb", background: input === s.text ? "#1a1a1a" : "#fff",
                color: input === s.text ? "#fff" : "#6b7280",
                fontSize: 12, fontWeight: 600, transition: "all 0.15s",
                display: "flex", alignItems: "center", gap: 5,
              }}>
                <span>{s.icon}</span>{s.label}
              </button>
            ))}
          </div>

          {/* ── Tone Selector Bar ── */}
          <div style={{ background: "#fff", borderRadius: 20, border: "1.5px solid #f0f0eb", padding: "18px 20px", marginBottom: 20, boxShadow: "0 2px 12px rgba(0,0,0,0.04)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <div style={{ fontSize: 10, fontWeight: 800, color: "#9ca3af", letterSpacing: "2px", textTransform: "uppercase", flexShrink: 0 }}>Rewrite as:</div>
              <div style={{ display: "flex", gap: 7, flexWrap: "wrap", flex: 1 }}>
                {TONES.map(t => (
                  <button key={t.id} onClick={() => setToTone(t.id)} style={{
                    padding: "7px 14px", borderRadius: 12, fontSize: 12, fontWeight: 700, transition: "all 0.15s", cursor: "pointer",
                    border: `2px solid ${toTone === t.id ? t.color : "#f0f0eb"}`,
                    background: toTone === t.id ? t.color : "#fff",
                    color: toTone === t.id ? "#fff" : "#6b7280",
                    boxShadow: toTone === t.id ? `0 3px 12px ${t.color}30` : "none",
                    display: "flex", alignItems: "center", gap: 5,
                  }}>
                    <span>{t.icon}</span>{t.label}
                  </button>
                ))}
              </div>
              {/* Swap button */}
              <button onClick={swap} title="Swap and rewrite" style={{
                width: 38, height: 38, borderRadius: 12, border: "1.5px solid #f0f0eb",
                background: "#fafaf8", fontSize: 18, cursor: "pointer",
                transition: "all 0.2s", flexShrink: 0,
                display: "flex", alignItems: "center", justifyContent: "center",
              }}
                onMouseEnter={e => { e.currentTarget.style.background = "#1a1a1a"; e.currentTarget.style.color = "#fff"; }}
                onMouseLeave={e => { e.currentTarget.style.background = "#fafaf8"; e.currentTarget.style.color = "inherit"; }}
                title="Use output as new input"
              >⇄</button>
            </div>

            {/* Active tone description */}
            {toToneObj && (
              <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid #f5f5f2", display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ width: 8, height: 8, borderRadius: "50%", background: toToneObj.color }} />
                <span style={{ fontSize: 12, color: toToneObj.color, fontWeight: 700 }}>{toToneObj.label}:</span>
                <span style={{ fontSize: 12, color: "#9ca3af" }}>{toToneObj.desc}</span>
              </div>
            )}
          </div>

          {/* ── Split Pane ── */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 24 }}>

            {/* Input pane */}
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#9ca3af" }} />
                  <span style={{ fontSize: 12, fontWeight: 700, color: "#6b7280", textTransform: "uppercase", letterSpacing: "1.5px" }}>Original</span>
                </div>
                <span style={{ fontSize: 11, color: "#d1d5db" }}>{input.trim().split(/\s+/).filter(Boolean).length} words</span>
              </div>
              <div style={{ flex: 1, background: "#fff", borderRadius: 18, border: "1.5px solid #f0f0eb", overflow: "hidden", boxShadow: "0 2px 12px rgba(0,0,0,0.04)" }}>
                {/* Pane header */}
                <div style={{ padding: "12px 16px", borderBottom: "1px solid #f5f5f2", background: "#fafaf8", display: "flex", gap: 5 }}>
                  <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#ff5f57" }} />
                  <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#febc2e" }} />
                  <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#28c840" }} />
                  <span style={{ fontSize: 11, color: "#c7c7c0", marginLeft: 8, fontWeight: 600 }}>Paste your text here</span>
                </div>
                <textarea
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  placeholder="Paste or type any text here — an email, bio, announcement, pitch, message, or anything you want to rewrite in a different tone..."
                  style={{
                    width: "100%", padding: "20px", border: "none", outline: "none",
                    background: "transparent", color: "#1a1a1a", fontSize: 14,
                    lineHeight: 1.8, fontFamily: "'DM Sans', sans-serif", minHeight: 280,
                  }}
                />
              </div>
            </div>

            {/* Output pane */}
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ width: 8, height: 8, borderRadius: "50%", background: toToneObj?.color || "#e11d48" }} />
                  <span style={{ fontSize: 12, fontWeight: 700, color: toToneObj?.color || "#e11d48", textTransform: "uppercase", letterSpacing: "1.5px" }}>{toToneObj?.label || "Rewritten"}</span>
                </div>
                <span style={{ fontSize: 11, color: "#d1d5db" }}>{output.trim().split(/\s+/).filter(Boolean).length} words</span>
              </div>
              <div style={{ flex: 1, background: "#fff", borderRadius: 18, border: `1.5px solid ${toToneObj?.color + "30" || "#f0f0eb"}`, overflow: "hidden", boxShadow: `0 2px 12px ${toToneObj?.color + "10" || "rgba(0,0,0,0.04)"}` }}>
                {/* Pane header */}
                <div style={{ padding: "12px 16px", borderBottom: "1px solid #f5f5f2", background: toToneObj?.color + "06", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div style={{ display: "flex", gap: 5 }}>
                    <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#ff5f57" }} />
                    <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#febc2e" }} />
                    <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#28c840" }} />
                    <span style={{ fontSize: 11, color: toToneObj?.color, marginLeft: 8, fontWeight: 700 }}>{toToneObj?.icon} {toToneObj?.label} tone</span>
                  </div>
                </div>
                <div
                  className="shimmer"
                  key={toTone + input.slice(0, 20)}
                  style={{ padding: "20px", minHeight: 280, fontSize: 14, color: "#1a1a1a", lineHeight: 1.8 }}
                >
                  {output || <span style={{ color: "#d1d5db" }}>Your rewritten text will appear here as you type...</span>}
                </div>
              </div>
            </div>
          </div>

          {/* ── Stats Row ── */}
          {output && input && (
            <div className="fade-in" style={{ background: "#fff", borderRadius: 18, border: "1.5px solid #f0f0eb", padding: "18px 24px", marginBottom: 28, display: "flex", alignItems: "center", gap: 32, boxShadow: "0 2px 12px rgba(0,0,0,0.03)", flexWrap: "wrap" }}>
              {[
                { label: "Original words",  val: stats.origWords },
                { label: "Rewritten words", val: stats.newWords  },
                { label: "Word change",     val: `${stats.newWords > stats.origWords ? "+" : ""}${stats.newWords - stats.origWords}` },
                { label: "Tone applied",    val: toToneObj?.label },
                { label: "Original chars",  val: stats.origChars },
                { label: "New chars",       val: stats.newChars  },
              ].map(({ label, val }) => (
                <div key={label} style={{ textAlign: "center" }}>
                  <div style={{ fontSize: 20, fontWeight: 900, color: toToneObj?.color || "#1a1a1a", fontFamily: "'Playfair Display', serif" }}>{val}</div>
                  <div style={{ fontSize: 10, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "1px", fontWeight: 700, marginTop: 2 }}>{label}</div>
                </div>
              ))}
            </div>
          )}

          {/* ── All Tones Preview ── */}
          {input.trim() && (
            <div style={{ marginBottom: 28 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: "#9ca3af", letterSpacing: "2px", textTransform: "uppercase", marginBottom: 14 }}>All Tones Preview</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 12 }}>
                {TONES.map((t, i) => {
                  const preview = rewriteTone(input, t.id);
                  const first80 = preview.split(" ").slice(0, 18).join(" ") + (preview.split(" ").length > 18 ? "…" : "");
                  return (
                    <div
                      key={t.id}
                      onClick={() => setToTone(t.id)}
                      style={{
                        background: toTone === t.id ? t.color + "08" : "#fff",
                        borderRadius: 14, padding: "14px 16px",
                        border: `1.5px solid ${toTone === t.id ? t.color + "40" : "#f0f0eb"}`,
                        cursor: "pointer", transition: "all 0.15s",
                        boxShadow: toTone === t.id ? `0 3px 16px ${t.color}15` : "none",
                      }}
                      onMouseEnter={e => { e.currentTarget.style.borderColor = t.color + "40"; e.currentTarget.style.transform = "translateY(-2px)"; }}
                      onMouseLeave={e => { e.currentTarget.style.borderColor = toTone === t.id ? t.color + "40" : "#f0f0eb"; e.currentTarget.style.transform = ""; }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 8 }}>
                        <span style={{ fontSize: 15 }}>{t.icon}</span>
                        <span style={{ fontSize: 12, fontWeight: 800, color: t.color }}>{t.label}</span>
                        {toTone === t.id && <span style={{ fontSize: 10, color: t.color, background: t.color + "15", padding: "1px 6px", borderRadius: 20, fontWeight: 700, marginLeft: "auto" }}>active</span>}
                      </div>
                      <p style={{ fontSize: 12, color: "#6b7280", lineHeight: 1.65, margin: 0 }}>{first80}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div style={{ textAlign: "center", marginTop: 40, padding: "16px", fontSize: 10, color: "#e5e5e0", letterSpacing: "2px", textTransform: "uppercase", borderTop: "1px solid #f0f0eb" }}>
          ToneShift · Day 14 of 30 · #VibeCoding
        </div>
      </div>
    </>
  );
}