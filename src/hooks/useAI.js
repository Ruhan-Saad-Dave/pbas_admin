import { useCallback, useState } from 'react';
import { api } from '../api/client';

export function useAI() {
  const [messages, setMessages] = useState([]);
  const [quickHelp, setQuickHelp] = useState(null);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState(null);

  const loadSession = useCallback(async () => {
    try {
      const [sess, qh] = await Promise.all([
        api.supportChat.getSession().catch(() => null),
        api.supportChat.quickHelp().catch(() => null),
      ]);
      if (Array.isArray(sess?.messages)) setMessages(sess.messages);
      if (qh) setQuickHelp(qh);
    } catch {
      // non-blocking
    }
  }, []);

  async function ask(prompt, { voiceUsed = false } = {}) {
    setLoading(true);
    setError(null);
    setMessages(m => [...m, { role: 'user', content: prompt }]);
    try {
      const data = await api.supportChat.chat({
        message: prompt,
        voiceUsed,
        routePath: window.location.pathname,
      });
      if (Array.isArray(data?.messages)) {
        setMessages(data.messages);
      } else {
        setMessages(m => [
          ...m,
          { role: 'assistant', content: data?.reply || 'Done.', guidance_points: data?.guidance_points || [] },
        ]);
      }
    } catch (e) {
      setError(e.message || 'Something went wrong while processing your AI request.');
      setMessages(m => m.slice(0, -1));
    } finally {
      setLoading(false);
    }
  }

  async function clear() {
    setError(null);
    try {
      await api.supportChat.clearSession();
    } catch {
      // ignore
    }
    setMessages([]);
  }

  return { messages, quickHelp, loading, error, ask, clear, loadSession };
}
