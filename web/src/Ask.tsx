import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { citedPassages, readStatus, type Message, type Passage } from './answers';
import { api, errorText, request } from './api';
import { Exchange } from './Exchange';
import { ErrorMessage, HeaderButton, Icon } from './ui';

type Event = {
  passages?: Passage[];
  candidates?: {
    finishReason?: string;
    content?: { parts?: { text?: string; thought?: boolean }[] };
  }[];
};

const depthKey = 'answerDepth';

const depths = [
  { id: 'quick', label: 'Quick', detail: 'Short and straight to the point' },
  { id: 'standard', label: 'Standard', detail: 'A balanced answer' },
  { id: 'thorough', label: 'Thorough', detail: 'Reads more of your files and explains more' },
  { id: 'deep', label: 'Deep', detail: 'Takes the longest and covers the most' },
] as const;

type Depth = (typeof depths)[number]['id'];

export default function Ask({
  courseId,
  conversationId,
  onSaved,
  onNoted,
}: {
  courseId: string;
  conversationId: string;
  onSaved: () => Promise<void>;
  onNoted: () => Promise<void>;
}) {
  const path = `/api/courses/${courseId}/conversations/${conversationId}`;
  const [messages, setMessages] = useState<Message[]>();
  const [saved, setSaved] = useState(false);
  const [reply, setReply] = useState<Message>();
  const [typed, setTyped] = useState('');
  const [depth, setDepth] = useState(loadDepth);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const scroller = useRef<HTMLDivElement>(null);
  const isAtEnd = useRef(true);

  useLayoutEffect(() => {
    const box = scroller.current;
    if (box && isAtEnd.current) box.scrollTop = box.scrollHeight;
  }, [messages, reply, error]);

  useEffect(() => {
    let ignore = false;
    api<Message[]>(path).then(
      (messages) => {
        if (ignore) return;
        setMessages(messages);
        setSaved(messages.length > 0);
      },
      (e) => !ignore && setError(errorText(e)),
    );

    return () => {
      ignore = true;
    };
  }, [path]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = typed.trim();
    if (!question || busy) return;
    let isAnswered = false;
    isAtEnd.current = true;
    setBusy(true);
    setError('');
    setTyped('');
    setReply({ question, answer: '', passages: [] });

    try {
      const message = await askQuestion(courseId, conversationId, question, depth, setReply);
      setMessages((messages) => [...(messages ?? []), message]);
      setReply(undefined);
      isAnswered = true;
      await api(path, 'POST', { ...message, followUp: saved }).catch((e) => {
        throw new Error(`This answer wasn't saved. ${errorText(e)}`);
      });
      setSaved(true);
      if (!saved) onSaved().catch(() => {});
    } catch (e) {
      setError(errorText(e));
      if (!isAnswered) setTyped((typed) => typed || question);
    } finally {
      setBusy(false);
    }
  }

  function changeDepth(depth: Depth) {
    localStorage.setItem(depthKey, depth);
    setDepth(depth);
  }

  function sendOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.form!.requestSubmit();
  }

  function followEnd() {
    const box = scroller.current!;
    if (box.clientHeight) isAtEnd.current = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
  }

  const isNew = messages?.length === 0 && !reply;

  return (
    <div className={`flex h-full flex-col ${isNew ? 'justify-center pb-[12vh]' : ''}`}>
      <div
        ref={scroller}
        onScroll={followEnd}
        className={`min-h-0 overflow-y-auto ${isNew ? '' : 'flex-1'}`}
      >
        <div className="mx-auto grid max-w-3xl gap-12 px-6 py-8">
          {!messages && !error && <p>Loading…</p>}
          {messages?.map((message, index) => (
            <div key={index} className="grid min-w-0 grid-cols-1 gap-3">
              <Exchange courseId={courseId} message={message} />
              <SaveNote courseId={courseId} message={message} onNoted={onNoted} />
            </div>
          ))}
          {reply && <Exchange courseId={courseId} message={reply} writing />}
          {busy && !reply?.answer && <p role="status" className="-mt-8">Thinking…</p>}
          {error && <ErrorMessage>{error}</ErrorMessage>}
        </div>
      </div>
      {messages && (
        <form className="mx-auto w-full max-w-3xl px-4 pb-4" onSubmit={submit}>
          <div className="flex items-end gap-2 rounded-xl border border-line bg-page p-2 focus-within:border-body">
            <textarea
              aria-label="Question"
              placeholder="Ask a question"
              className="field-sizing-content max-h-48 min-h-9 min-w-0 flex-1 resize-none px-2 py-1.5 text-heading outline-none placeholder:text-body"
              rows={1}
              maxLength={2000}
              required
              autoFocus={!document.activeElement?.matches('input')}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={sendOnEnter}
            />
            <button
              type="submit"
              aria-label="Ask"
              title="Ask"
              disabled={busy || !typed.trim()}
              className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg bg-heading text-page hover:opacity-90 disabled:cursor-default disabled:bg-heading/10 disabled:text-body disabled:hover:opacity-100"
            >
              <Icon name="send" />
            </button>
          </div>
          <DepthSlider depth={depth} onChange={changeDepth} />
        </form>
      )}
    </div>
  );
}

function DepthSlider({ depth, onChange }: { depth: Depth; onChange: (depth: Depth) => void }) {
  const place = depths.findIndex(({ id }) => id === depth);
  const { label, detail } = depths[place];

  return (
    <label title={detail} className="mt-2 flex w-fit cursor-pointer items-center gap-3 px-4.25 text-sm">
      Answer depth
      <span className="relative flex w-28 items-center justify-between rounded-full has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent">
        <span aria-hidden className="absolute inset-x-2 h-0.5 bg-line">
          <span
            className="block h-full bg-heading"
            style={{ width: `${(place / (depths.length - 1)) * 100}%` }}
          />
        </span>
        {depths.map(({ id }, index) => (
          <span key={id} aria-hidden className="relative grid size-4 place-items-center">
            <span className={`rounded-full ${dotStyle(index - place)}`} />
          </span>
        ))}
        <input
          type="range"
          className="absolute inset-0 m-0 size-full cursor-pointer opacity-0"
          min={0}
          max={depths.length - 1}
          step={1}
          value={place}
          aria-label="Answer depth"
          aria-valuetext={`${label}. ${detail}`}
          onChange={(event) => onChange(depths[event.target.valueAsNumber].id)}
        />
      </span>
      <span className="text-heading">{label}</span>
    </label>
  );
}

function dotStyle(distance: number) {
  if (distance === 0) return 'size-3.5 bg-heading';
  return distance < 0 ? 'size-2 bg-heading' : 'size-2 border-2 border-body bg-page';
}

function loadDepth(): Depth {
  const saved = localStorage.getItem(depthKey);
  return depths.find(({ id }) => id === saved)?.id ?? 'standard';
}

function SaveNote({
  courseId,
  message,
  onNoted,
}: {
  courseId: string;
  message: Message;
  onNoted: () => Promise<void>;
}) {
  const [state, setState] = useState<'saving' | 'saved'>();
  const [error, setError] = useState('');

  async function save() {
    setState('saving');
    setError('');

    try {
      await api(`/api/courses/${courseId}/notes`, 'POST', message);
      setState('saved');
      onNoted().catch(() => {});
    } catch (e) {
      setState(undefined);
      setError(errorText(e));
    }
  }

  return (
    <div className="-ml-2.5 flex flex-wrap items-center gap-2 text-sm">
      <HeaderButton disabled={state === 'saving'} onClick={save}>
        <span className="flex items-center gap-2">
          <Icon name="note" />
          <span role="status">{state === 'saved' ? 'Saved to artifacts' : 'Save to artifacts'}</span>
        </span>
      </HeaderButton>
      {error && <ErrorMessage>{error}</ErrorMessage>}
    </div>
  );
}

async function askQuestion(
  courseId: string,
  conversationId: string,
  question: string,
  depth: Depth,
  onChange: (message: Message) => void,
): Promise<Message> {
  const response = await request(`/api/courses/${courseId}/ask`, 'POST', {
    conversationId,
    question,
    depth,
  });
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
  let message: Message = { question, answer: '', passages: [] };
  let finishReason: string | undefined;
  let unread = '';

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const lines = (unread + value).split('\n');
    unread = lines.pop()!;

    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const { passages, candidates }: Event = JSON.parse(line.slice(5));
      const [candidate] = candidates ?? [];
      const text = (candidate?.content?.parts ?? [])
        .map((part) => (part.thought ? '' : (part.text ?? '')))
        .join('');
      finishReason = candidate?.finishReason ?? finishReason;
      message = {
        question,
        answer: message.answer + text,
        passages: passages ?? message.passages,
      };
    }
    if (message.answer.includes('\n')) onChange(message);
  }

  if (finishReason !== 'STOP' || !readStatus(message.answer).text.trim()) {
    throw new Error("The LLM didn't finish its answer. Try asking again");
  }
  return { ...message, passages: citedPassages(message) };
}
