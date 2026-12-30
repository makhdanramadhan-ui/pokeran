import { useEffect, useRef, useState, type KeyboardEvent, type SubmitEvent } from 'react';
import { MAX_CHAT_LENGTH, type ChatMessage } from '../../shared/protocol.ts';
import { messages } from '../i18n/language.ts';
import type { RoomConnection } from '../roomConnection.ts';
import { Icon } from './Icon.tsx';

const MAX_UNREAD_SHOWN = 9;

interface ChatProps {
  chat: ChatMessage[];
  youId: string;
  connection: RoomConnection;
}

export function Chat({ chat, youId, connection }: ChatProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [lastSeenId, setLastSeenId] = useState(() => chat.at(-1)?.id);
  const t = messages().chat;
  const firstUnseen = chat.findIndex(({ id }) => id === lastSeenId) + 1;
  const unread = isOpen
    ? 0
    : chat.slice(firstUnseen).filter(({ playerId }) => playerId !== youId).length;

  function close() {
    setLastSeenId(chat.at(-1)?.id);
    setIsOpen(false);
  }

  return (
    <>
      <button
        type="button"
        className="round-button chat-button"
        aria-label={unread > 0 ? t.unread(unread) : t.title}
        aria-expanded={isOpen}
        onClick={() => (isOpen ? close() : setIsOpen(true))}
      >
        <Icon name="chat" />
        {unread > 0 && (
          <span className="chat-unread" aria-hidden="true">
            {unread > MAX_UNREAD_SHOWN ? `${MAX_UNREAD_SHOWN}+` : unread}
          </span>
        )}
      </button>
      {isOpen && <ChatPanel chat={chat} youId={youId} connection={connection} onClose={close} />}
    </>
  );
}

function ChatPanel({ chat, youId, connection, onClose }: ChatProps & { onClose: () => void }) {
  const [text, setText] = useState('');
  const list = useRef<HTMLUListElement>(null);
  const { chat: t, close, you } = messages();

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [chat]);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!text.trim()) return;
    connection.send({ type: 'chat', text });
    setText('');
  }

  function closeOnEscape({ key }: KeyboardEvent) {
    if (key === 'Escape') onClose();
  }

  return (
    <section className="chat-panel" aria-label={t.title} onKeyDown={closeOnEscape}>
      <header>
        <h2>{t.title}</h2>
        <button
          type="button"
          className="icon-button"
          aria-label={close}
          data-sound="back"
          onClick={onClose}
        >
          <Icon name="close" />
        </button>
      </header>
      <ul ref={list} role="log">
        {chat.length === 0 && <li className="chat-empty">{t.empty}</li>}
        {chat.map((message) => (
          <li key={message.id} className={message.playerId === youId ? 'chat-yours' : undefined}>
            <strong>{message.playerId === youId ? you : message.name}</strong>
            {message.text}
          </li>
        ))}
      </ul>
      <form onSubmit={submit}>
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={MAX_CHAT_LENGTH}
          aria-label={t.placeholder}
          placeholder={t.placeholder}
          autoComplete="off"
          enterKeyHint="send"
          autoFocus
        />
        <button className="button button-primary" aria-label={t.send} disabled={!text.trim()}>
          <Icon name="send" />
        </button>
      </form>
    </section>
  );
}
