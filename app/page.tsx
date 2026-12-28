"use client";
import { useEffect, useRef, useState } from "react";

type Attach = { url?: string; kind?: string; artifact?: string };
type Turn = { key: string; model?: string; prompt: string; attach?: Attach; snap?: any; error?: string };
type Chat = { id: string; conversation?: string; turns: Turn[] };

const examples = ["A product photo of a blue ceramic mug on linen", "An illustration of paper boats on a rainy street", "Help me make a poster for a college music night"];
const working = (t: Turn) => (t.snap ? !["finished", "waiting_for_input"].includes(t.snap.phase) : !t.error);

async function call(body: object | FormData) {
  const form = body instanceof FormData;
  const res = await fetch(form ? "/api/upload" : "/api/agent", { method: "POST", body: form ? body : JSON.stringify(body) });
  const data = await res.json().catch(() => ({ error: `Server error ${res.status}` }));
  if (!res.ok) throw new Error(data.error);
  return data;
}

export default function Page() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [current, setCurrent] = useState("");
  const [text, setText] = useState("");
  const [link, setLink] = useState("");
  const [attach, setAttach] = useState<Attach>();
  const [note, setNote] = useState("");
  const [model, setModel] = useState("fal-ai/flux/schnell");
  const loaded = useRef(false);
  const chat = chats.find((c) => c.id === current);
  const last = chat?.turns.at(-1);
  const busy = !!last && (working(last) || last.snap?.phase === "waiting_for_input");

  // History lives in this browser only.
  useEffect(() => {
    try { setChats(JSON.parse(localStorage.getItem("chats") || "[]")); } catch {}
    loaded.current = true;
  }, []);
  useEffect(() => {
    if (loaded.current) try { localStorage.setItem("chats", JSON.stringify(chats)); } catch {}
  }, [chats]);

  const patch = (chatId: string, key: string, change: Partial<Turn>) =>
    setChats((all) => all.map((c) => c.id !== chatId ? c : {
      ...c,
      conversation: change.snap?.conversation ?? c.conversation,
      turns: c.turns.map((t) => (t.key === key ? { ...t, ...change } : t)),
    }));

  // Check unfinished tasks every 1.5s. This also resumes them after a reload.
  useEffect(() => {
    const open = chats.flatMap((c) => c.turns.filter((t) => t.snap && working(t)).map((t) => ({ c, t })));
    if (!open.length) return;
    const timer = setTimeout(() => open.forEach(async ({ c, t }) => {
      try { patch(c.id, t.key, { snap: await call({ action: "get", id: t.snap.id }), error: undefined }); }
      catch (e: any) { patch(c.id, t.key, { error: e.message }); }
    }), 1500);
    return () => clearTimeout(timer);
  }, [chats]);

  async function start(chatId: string, turn: Turn, conversation?: string) {
    patch(chatId, turn.key, { error: undefined });
    try { patch(chatId, turn.key, { snap: await call({ action: "start", ...turn, conversation }) }); }
    catch (e: any) { patch(chatId, turn.key, { error: e.message }); }
  }

  function send() {
    if (!text.trim() || busy) return;
    const url = link.trim();
    const linked: Attach | undefined = /\.(png|jpe?g|webp)(\?|$)/i.test(url) ? { url, kind: "image" } : undefined;
    const prompt = url && !linked && !attach ? `${text}\n${url}` : text;
    const turn: Turn = { key: crypto.randomUUID(), model, prompt, attach: attach ?? linked };
    const id = chat?.id ?? crypto.randomUUID();
    setChats((all) => chat ? all.map((c) => (c.id === id ? { ...c, turns: [...c.turns, turn] } : c)) : [{ id, turns: [turn] }, ...all]);
    setCurrent(id); setText(""); setLink(""); setAttach(undefined);
    start(id, turn, chat?.conversation);
  }

  async function upload(file?: File) {
    if (!file) return;
    if (file.size > 4_000_000) return setNote("That file is over 4 MB. Paste a link to it instead.");
    setNote("Uploading…");
    const form = new FormData();
    form.append("file", file);
    try { setAttach(await call(form)); setNote(""); } catch (e: any) { setNote(e.message); }
  }

  const switchTo = (id: string) => { setCurrent(id); setAttach(undefined); setNote(""); };

  return (
    <div className="app">
      <aside>
        <button onClick={() => switchTo("")}>+ New chat</button>
        {chats.map((c) => (<button key={c.id} className={c.id === current ? "on" : ""} onClick={() => switchTo(c.id)}>{c.turns[0].prompt.slice(0, 28)}</button>))}
      </aside>
      <main>
        <div className="thread">
          {!chat && (<div>
            <h1>What do you want to make?</h1>
            <p>Describe an image. You can attach your own to edit. You approve each generation before it runs.</p>
            {examples.map((x) => (<p key={x}><button onClick={() => setText(x)}>{x}</button></p>))}
          </div>)}
          {chat?.turns.map((t) => (
            <section key={t.key}>
              <div className="me">{t.prompt}{t.attach && " 📎"}</div>
              <p className="text">{t.snap?.text}</p>
              {t.snap?.steps.map((s: any) => (<div key={s.id} className={s.error ? "error" : ""}>{s.name}: {s.error ?? s.status.replace("_", " ")}</div>))}
              {t.snap?.media.map((m: any) => m.files.filter((f: any) => /^(image|video|audio)/.test(f.mime_type)).map((f: any) => (
                <div key={f.url}>
                  {f.mime_type.startsWith("video") ? <video src={f.url} controls /> : f.mime_type.startsWith("audio") ? <audio src={f.url} controls /> : <img src={f.url} alt={t.prompt} />}
                  <div className="row">
                    <button onClick={() => setAttach({ artifact: m.id })}>Edit this</button>
                    <a href={f.url} target="_blank">Open full size</a>
                  </div>
                </div>)))}
              {t.snap?.phase === "waiting_for_input" && t.snap.pending.map((p: any) => (<Ask key={p.id} request={p} onAnswer={async (answer) => {
                try { patch(chat.id, t.key, { snap: await call({ action: "answer", id: t.snap.id, key: `answer-${p.id}-${JSON.stringify(answer).length}-${Date.now()}`, input: { input_request_id: p.id, answer } }), error: undefined }); }
                catch (e: any) { patch(chat.id, t.key, { error: e.message }); }
              }} />))}
              {working(t) && (<div className="row">
                <span role="status">Working… this can take a minute.</span>
                {t.snap && <button onClick={() => call({ action: "cancel", id: t.snap.id }).then((snap) => patch(chat.id, t.key, { snap })).catch((e) => patch(chat.id, t.key, { error: e.message }))}>Cancel</button>}
              </div>)}
              {(t.error || t.snap?.error) && <p className="error">{t.error || t.snap.error}</p>}
              {t.error && !t.snap && <button onClick={() => start(chat.id, t, chat.conversation)}>Try again</button>}
              {["failed", "cancelled", "incomplete"].includes(t.snap?.status) && <p>This task {t.snap.status === "incomplete" ? "stopped early" : `was ${t.snap.status}`}. Send a new message to try again.</p>}
            </section>
          ))}
        </div>
        <div className="composer">
          {(attach || note) && (<div className="row">
            {note || (attach?.artifact ? "Editing a result" : `Attached ${attach?.kind}`)}
            <button onClick={() => { setAttach(undefined); setNote(""); }}>Remove</button>
          </div>)}
          <div className="row">
            <textarea rows={2} aria-label="Your request" placeholder="Describe what you want" value={text} onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
            <button className="primary" disabled={busy || !text.trim() || note === "Uploading…"} onClick={send}>Send</button>
          </div>
          <div className="row">
            <select aria-label="Image model" value={model} onChange={(e) => setModel(e.target.value)}>
              {["fal-ai/flux/schnell", "fal-ai/flux/dev", "google/nano-banana-2.1", "openai/gpt-image-2"].map((m) => (<option key={m}>{m}</option>))}
            </select>
            <input type="file" accept="image/*" aria-label="Attach a file" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
            <input className="grow" placeholder="or paste an image link" value={link} onChange={(e) => setLink(e.target.value)} />
          </div>
        </div>
      </main>
    </div>
  );
}

// The agent's questions and approvals.
function Ask({ request, onAnswer }: { request: any; onAnswer: (a: object) => Promise<void> }) {
  const [picked, setPicked] = useState<Record<string, string[]>>({});
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const submit = async (a: object) => { setSending(true); await onAnswer(a); setSending(false); };

  if (request.kind === "approval") return (
    <div><p>{request.prompt}</p><div className="row">
      {request.accepted_answers.map((d: string) => (<button key={d} disabled={sending} onClick={() => submit({ kind: "approval", decision: d })}>{d === "approve" ? "Approve" : "Reject"}</button>))}
    </div></div>
  );
  const answers = request.questions.map((q: any) => ({ question_id: q.id, selected_option_ids: picked[q.id] ?? [], ...(typed[q.id]?.trim() && { text: typed[q.id].trim() }) }));
  return (
    <div>
      <p>{request.prompt}</p>
      {request.questions.map((q: any) => (<div key={q.id}>
        <b>{q.text}</b>
        <div className="row">
          {q.options.map((o: any) => {
            const now = picked[q.id] ?? [];
            const on = now.includes(o.id);
            return (<button key={o.id} className={on ? "on" : ""} onClick={() => setPicked({ ...picked, [q.id]: on ? now.filter((i) => i !== o.id) : q.multiple ? [...now, o.id] : [o.id] })}>{o.label}</button>);
          })}
          {q.allow_text && <input aria-label={q.text} placeholder="Or type your answer" onChange={(e) => setTyped({ ...typed, [q.id]: e.target.value })} />}
        </div>
      </div>))}
      <button className="primary" disabled={sending || answers.some((a: any) => !a.selected_option_ids.length && !a.text)} onClick={() => submit({ kind: "answers", answers })}>Answer</button>
    </div>
  );
}
