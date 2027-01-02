import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { apiRequest } from '@/lib/api';
import { report } from '@/lib/report';
import { supabase } from '@/lib/supabase';
import { colors, styles } from './ui';

type Message = { id: number; user_id: string; body: string };
const REACTIONS = ['❤️', '😂', '🔥', '👏'];

export function LiveChat({ streamId }: { streamId: string }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [reactions, setReactions] = useState<{ id: number; emoji: string }[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const known = useRef(new Set<string>());
  const list = useRef<FlatList<Message>>(null);

  const add = useCallback((rows: Message[]) => {
    setMessages((current) => {
      const byId = new Map([...current, ...rows].map((row) => [row.id, row]));
      return [...byId.values()].sort((a, b) => a.id - b.id).slice(-100);
    });
    const unknown = [...new Set(rows.map((row) => row.user_id))].filter((id) => !known.current.has(id));
    if (!unknown.length) return;
    unknown.forEach((id) => known.current.add(id));
    void supabase.from('profiles').select('id,username,display_name').in('id', unknown).then(({ data }) => {
      setNames((current) => ({ ...current, ...Object.fromEntries((data ?? []).map((p) => [p.id, p.display_name || `@${p.username ?? 'user'}`])) }));
    });
  }, []);

  useEffect(() => {
    const channel = supabase.channel(`stream:${streamId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `stream_id=eq.${streamId}` }, ({ new: row }) => add([row as Message]))
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'stream_reactions', filter: `stream_id=eq.${streamId}` }, ({ new: row }) => setReactions((current) => [...current.slice(-7), row as { id: number; emoji: string }]))
      .on('broadcast', { event: 'message_hidden' }, ({ payload }) => setMessages((current) => current.filter((m) => String(m.id) !== String(payload.messageId))))
      .subscribe((status) => {
        if (status !== 'SUBSCRIBED') return;
        void apiRequest<Message[]>(`/streams/${streamId}/chat`, undefined, 'GET').then(add)
          .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Chat is unavailable.'));
      });
    return () => { void supabase.removeChannel(channel); };
  }, [streamId, add]);

  async function send() {
    if (!draft.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      add([await apiRequest<Message>(`/streams/${streamId}/chat`, { message: draft })]);
      setDraft('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Message could not be sent.');
    }
    setBusy(false);
  }

  const react = (emoji: string) => void apiRequest(`/streams/${streamId}/reactions`, { emoji })
    .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Reaction could not be sent.'));

  return (
    <View style={{ flex: 1, padding: 12, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        {REACTIONS.map((emoji) => <Pressable key={emoji} onPress={() => react(emoji)} accessibilityLabel={`React ${emoji}`}><Text style={{ fontSize: 24 }}>{emoji}</Text></Pressable>)}
        <Text style={{ flex: 1, textAlign: 'right' }} numberOfLines={1}>{reactions.map((r) => r.emoji).join(' ')}</Text>
      </View>
      <FlatList
        ref={list}
        data={messages}
        keyExtractor={(item) => String(item.id)}
        onContentSizeChange={() => list.current?.scrollToEnd()}
        ListEmptyComponent={<Text style={styles.muted}>Say hello. Hold a message to report it.</Text>}
        renderItem={({ item }) => (
          <Pressable onLongPress={() => report('message', item.id)} style={{ paddingVertical: 4 }}>
            <Text style={styles.bio}><Text style={{ color: colors.accent, fontWeight: '700' }}>{names[item.user_id] ?? 'Viewer'}  </Text>{item.body}</Text>
          </Pressable>
        )}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput style={[styles.input, { flex: 1 }]} value={draft} onChangeText={setDraft} placeholder="Write a message…" placeholderTextColor={colors.muted} maxLength={500} onSubmitEditing={() => void send()} returnKeyType="send" />
        <Pressable style={[styles.button, { justifyContent: 'center' }]} onPress={() => void send()} disabled={busy}><Text style={styles.buttonText}>Send</Text></Pressable>
      </View>
    </View>
  );
}
