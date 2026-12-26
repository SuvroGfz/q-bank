import React, { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { HelpCircle } from 'lucide-react-native';
import { qbankApi } from '../../src/lib/supabase';
import { useTheme } from '../../src/contexts/ThemeContext';
import { LoadingView } from '../../src/components/ui/LoadingView';
import { EmptyState } from '../../src/components/ui/EmptyState';

export default function QuestionShortRedirectScreen() {
  const { shortId } = useLocalSearchParams<{ shortId: string }>();
  const { colors } = useTheme();
  const router = useRouter();
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    const id = shortId ? parseInt(shortId, 10) : NaN;
    if (Number.isNaN(id)) {
      setNotFound(true);
      return;
    }

    qbankApi
      .getQuestionByShortId(id)
      .then((res) => {
        if (res) {
          router.replace(
            `/subjects/${res.subjectSlug}/${res.chapterSlug}/${res.subchapterSlug}/q/${res.question.order}` as never
          );
        } else {
          setNotFound(true);
        }
      })
      .catch(() => setNotFound(true));
  }, [shortId, router]);

  if (notFound) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <EmptyState
          icon={HelpCircle}
          title="Question Not Found"
          description={`We could not find question #${shortId}.`}
          actionLabel="Go to Dashboard"
          onAction={() => router.replace('/(tabs)')}
        />
      </View>
    );
  }

  return <LoadingView message="Opening question..." />;
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, justifyContent: 'center' },
});
