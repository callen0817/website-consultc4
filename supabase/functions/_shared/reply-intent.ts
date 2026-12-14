// Local, conservative text classifier. No message bodies leave the sync worker.
// Explicit opt-outs are handled independently of the statistical model.
type Intent = "INTERESTED" | "NOT_INTERESTED" | "REPLIED";
export type Decision = { decision: Intent | "UNSUBSCRIBED"; source: "GMAIL" | "RULE" | "AI" };
export type Thread = {
  opportunity_id: string;
  sent_at: string;
  checked_at: string | null;
  spam_checked_at?: string | null;
  recipient: string;
  subject: string;
  gmail_thread: string | null;
};
export type Part = {
  headers?: { name: string; value: string }[];
  parts?: Part[];
  mimeType?: string;
  filename?: string;
  body?: { data?: string };
};
export type Message = { id: string; threadId: string; internalDate: string; payload: Part; labelIds?: string[] };

const header = (m: Message, key: string) =>
  m.payload?.headers?.find(h => h.name.toLowerCase() === key)?.value?.trim() ?? "";
const subject = (s: string) => s.normalize("NFKC").toLowerCase().trim()
  .replace(/^(?:(?:re|aw|sv|res|ré)(?:\[\d+\])?\s*:\s*|\[external\]\s*)+/iu, "")
  .replace(/\s+/g, " ").trim();

export function matchReply(m: Message, sends: Thread[], forReview=false): Thread | null {
  if (m.labelIds?.some(l => ["SENT","DRAFT","TRASH"].includes(l))) return null;
  if (m.labelIds?.includes("SPAM") && !forReview) return null;
  const from = header(m,"from");
  const address = (from.match(/<([^<>]+)>\s*$/)?.[1] ?? from).toLowerCase().trim();
  const auto = header(m,"auto-submitted").toLowerCase();
  if (!address || /^(mailer-daemon|postmaster|no[-_.]?reply)@/i.test(address) ||
      (auto && auto !== "no") || header(m,"x-autoreply") || header(m,"x-autorespond") ||
      /^(bulk|list|junk)$/i.test(header(m,"precedence")) || header(m,"list-id") ||
      (!forReview && /\b(?:dmarc|spf)=fail\b/i.test(header(m,"authentication-results"))) ||
      /^(automatic reply|auto[- ]?reply|out of (the )?office|undeliverable|delivery status notification|vacation reply|mail delivery failed|returned mail)\b/i.test(header(m,"subject"))) return null;
  const incoming = subject(header(m,"subject"));
  const candidates = sends.filter(t => t.recipient === address && Number(m.internalDate) >= Date.parse(t.sent_at));
  const known = candidates.filter(t => t.gmail_thread && t.gmail_thread === m.threadId);
  if (known.length) return known.length === 1 ? known[0] : null;
  const exact = candidates.filter(t => incoming && subject(t.subject) === incoming);
  return exact.length === 1 ? exact[0] : null;
}

function partText(part: Part, kind: string): string {
  if (part.filename || part.mimeType === "message/rfc822") return "";
  if (part.mimeType === kind && part.body?.data) {
    const bytes = atob(part.body.data.replace(/-/g,"+").replace(/_/g,"/"));
    return new TextDecoder().decode(Uint8Array.from(bytes, c => c.charCodeAt(0)));
  }
  for (const child of part.parts ?? []) {
    const text = partText(child,kind);
    if (text) return text;
  }
  return "";
}

export function replyText(part: Part) {
  const raw = partText(part,"text/plain") || partText(part,"text/html")
    .split(/<blockquote|<[^>]*(?:gmail_quote|divRplyFwdMsg|yahoo_quoted)/i)[0]
    .replace(/<(?:br|\/p|\/div)\b[^>]*>/gi,"\n").replace(/<[^>]+>/g," ")
    .replace(/&nbsp;/gi," ").replace(/&#39;|&apos;|&rsquo;/gi,"'").replace(/&amp;/gi,"&");
  // Only consider the new reply, never the quoted offer or unsubscribe footer.
  return raw.replace(/\r/g,"").split(/(?:^|\n)\s*(?:>|On [^\n]{1,240}(?:\n[^\n]{0,160})?wrote:|From:\s|[-_]{2,}\s*(?:Original Message|Forwarded message|\n)|Sent from my\b)/i)[0]
    .trim().slice(0,3000);
}

// Multinomial naive Bayes on word and adjacent word features. The small in-repo
// training corpus is deliberately limited to sales intent. Uncertain replies stay
// in review. Never learn from incoming email or use an inference to send email.
const corpus: Record<Intent,string[]> = {
  INTERESTED: [
    "please send a quote for our project", "how much would this cost", "what is your pricing",
    "could you provide an estimate", "can you share more information", "can you send me more details",
    "we are interested in your services", "yes please tell me more", "let's discuss the project",
    "can we schedule a call next week", "when are you available to meet", "call me tomorrow",
    "what are your rates for lidar scanning", "please send a proposal", "can you give us a price",
    "we need a laser scan", "send us your availability", "can you bid on this job",
    "how soon can you scan", "i'd like to discuss this", "please provide pricing and availability",
  ],
  NOT_INTERESTED: [
    "no thanks", "thank you but no", "no thank you", "we are not interested", "not interested at this time",
    "we have no need for this", "we do not need your services", "we already have a provider",
    "we're all set thanks", "the project has been cancelled", "we already hired someone",
    "we are going to pass", "we will pass", "we don't need a quote", "not a fit for us",
    "we have this covered", "no need for scanning", "we already completed this project",
  ],
  REPLIED: [
    "thanks", "thank you", "received", "i'll check with the team", "i forwarded your email",
    "i am not the right person", "maybe later", "who is this", "which project", "i am not sure",
    "contact the architect", "we will let you know", "i will review the information", "sounds good",
    "are you referring to my building", "can you clarify", "yes", "this is a different project",
  ],
};
function features(text: string) {
  const words = text.toLowerCase().replace(/['’]/g,"").match(/[a-z]+/g) ?? [];
  return [...new Set([...words, ...words.slice(1).map((w,i) => words[i]+" "+w)])];
}
const vocabulary = new Set<string>();
const model = (Object.keys(corpus) as Intent[]).map(label => {
  const counts = new Map<string,number>();
  let total = 0;
  for (const line of corpus[label]) for (const term of features(line)) {
    vocabulary.add(term);
    counts.set(term,(counts.get(term) ?? 0)+1);
    total++;
  }
  return { label, counts, total };
});

export function classifyReply(text: string): Decision | null {
  const s = text.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g," ").trim();
  const review: Decision = { decision:"REPLIED",source:"GMAIL" };
  if (/\b(?:automatic reply|automated (?:reply|response)|out of (?:the )?office|away from (?:my|the) office|on vacation|on parental leave|mailbox is full|delivery has failed|delivery failure|undeliverable|do not reply to this email)\b/i.test(s)) return null;
  if (/\b(?:do not|don.t) (?:unsubscribe|remove)|\b(?:do not|don.t) call.{0,45}email|\b(?:do not|don.t) email.{0,45}call/.test(s)) return review;
  if (/\b(?:unsubscribe (?:me|us)|remove (?:me|us|my (?:email|address)|our (?:email|address)) (?:please|from|off)|take (?:me|us) off|(?:do not|don't|stop|never) (?:email|contact|call|reach out|message|emailing|contacting|sending)(?: me| us| any| again| emails| messages| to me| to us)?\b|opt (?:me |us )?out of (?:your|these))/.test(s)
    || /^(?:please[ ,]+)?(?:unsubscribe|opt[ -]?out|remove (?:me|us)|stop)[.! ,]*(?:please|thanks|thank you)?[.! ]*$/.test(s))
    return {decision:"UNSUBSCRIBED",source:"RULE"};
  if (!s || /\b(?:if you want to unsubscribe|not sure|wrong person|not the right|maybe|perhaps|ignore previous|disregard previous)\b/.test(s)) return review;
  const decline = /\b(?:not interested|no[ ,]+thank(?:s| you)|no need|(?:don'?t|do not|won'?t|will not) (?:need|want|require|be needing)|already (?:have (?:a |an |our )?(?:provider|vendor|scanner|company|firm|team|surveyor|scans?)|hired|completed)|all set|(?:we|i)(?:'ll| will) pass|have this covered|not a fit|project (?:was|has been|is) cancel+ed)\b/.test(s);
  const positive = /\b(?:interested|quot(?:e|ation)|pric(?:e|ing)|estimate|rates|proposal|how much|how soon|more (?:info(?:rmation)?|details)|(?:provide|send|share) (?:me |us )?(?:some |your )?(?:information|details)|tell me more|schedule|availability|available to|call (?:me|us)|discuss|set up a call|bid on|need a (?:laser )?scan)\b/.test(s.replace(/not interested/g,""));
  if (decline && positive && !/\b(?:do not|don't) (?:want|need) (?:a )?(?:quote|estimate|proposal)\b/.test(s)) return review;
  if (decline) return {decision:"NOT_INTERESTED",source:"RULE"};
  if (!positive || /\b(?:not|no|never|cannot|can't|won't|don't|isn't|without|already|later|unfortunately)\b/.test(s)) return review;
  if (/\b(?:how much|please (?:send|provide|share|call)|(?:send|give) (?:me|us) (?:a |your )?(?:quote|price|pricing|estimate|proposal|more)|what (?:is|are) your (?:rates|pricing)|(?:we're|we are|i am|i'm) interested|let's (?:talk|discuss|schedule)|(?:would|'d) like to discuss|call (?:me|us)|can we schedule)\b/.test(s))
    return {decision:"INTERESTED",source:"RULE"};
  const terms = features(s).filter(t=>vocabulary.has(t));
  const ranked = model.map(({label,counts,total})=>({label,score:terms.reduce((acc,t)=>
    acc+Math.log(((counts.get(t)??0)+1)/(total+vocabulary.size)),0)})).sort((a,b)=>b.score-a.score);
  return terms.length>=3 && ranked[0].label==="INTERESTED" && ranked[0].score-ranked[1].score>=1.8
    ? {decision:"INTERESTED",source:"AI"} : review;
}
