import { useState } from "react";
import axios from "axios";
import "./SupportChat.css";

const SUPPORT_ENDPOINT = "http://localhost:8000/api/support/ask";

export default function SupportChat() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      sender: "bot",
      text: "Hi! Ask me anything about CineBook ticket cancellation, refunds, or show timings.",
    },
  ]);

  const handleSend = async (e) => {
    e.preventDefault();
    const question = input.trim();
    if (!question || loading) return;

    setMessages((prev) => [...prev, { sender: "user", text: question }]);
    setInput("");
    setLoading(true);

    try {
      const { data } = await axios.post(SUPPORT_ENDPOINT, {
        question,
        query: question,
      });
      const reply =
        data.answer || data.response || data.reply || JSON.stringify(data);
      setMessages((prev) => [...prev, { sender: "bot", text: reply }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          sender: "bot",
          text: "AI Support service (8004) is offline right now. Start the Python RAG server and try again!",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="support-widget">
      {open && (
        <section className="support-window" aria-label="CineBook AI Support">
          <header className="support-header">
            <span>🤖 CineBook AI Support</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close support chat"
            >
              ✕
            </button>
          </header>

          <div className="support-messages">
            {messages.map((m, i) => (
              <div key={i} className={`chat-bubble ${m.sender}`}>
                {m.text}
              </div>
            ))}
            {loading && <div className="chat-bubble bot">Thinking...</div>}
          </div>

          <form onSubmit={handleSend} className="support-input-row">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about refunds, seats..."
              aria-label="Ask support question"
            />
            <button type="submit" disabled={loading}>
              Send
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className="support-fab"
        onClick={() => setOpen(!open)}
        aria-label="Toggle AI Support Chat"
      >
        {open ? "✕" : "💬 AI Help"}
      </button>
    </div>
  );
}