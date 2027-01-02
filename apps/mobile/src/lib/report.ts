import { Alert } from 'react-native';
import { apiRequest } from './api';

export function report(type: 'user' | 'stream' | 'message', targetId: string | number) {
  const send = (reason: string) => void apiRequest('/reports', { type, targetId: String(targetId), reason })
    .then(() => Alert.alert('Report sent', 'Thank you. A moderator will check it.'))
    .catch((cause: unknown) => Alert.alert('Could not report', cause instanceof Error ? cause.message : 'Try again.'));
  Alert.alert('Report', 'Why are you reporting this?', [
    { text: 'Abuse or hate', onPress: () => send('Abuse or hate speech') },
    { text: 'Spam or scam', onPress: () => send('Spam or scam') },
    { text: 'Cancel', style: 'cancel' },
  ], { cancelable: true });
}
