import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { InfoBanner } from '@/components/ui/InfoBanner';
import { Colors, FontSize, Spacing } from '@/constants/theme';

export type PhraseCardProps = {
  title: string;
  categoryLabel?: string;
  japanese: string;
  romaji: string;
  englishMeaning: string;
  taglishMeaning?: string;
  notes?: string;
  badgeLabel?: string;
  copyLabel?: string;
  copiedLabel?: string;
  isCopied?: boolean;
  isSaved?: boolean;
  onCopy?: () => void;
  onSave?: () => void;
  onToggleSave?: () => void;
  saveLabel?: string;
  unsaveLabel?: string;
  sourceModuleLabel?: string;
  style?: StyleProp<ViewStyle>;
};

export function PhraseCard({
  title,
  categoryLabel,
  japanese,
  romaji,
  englishMeaning,
  taglishMeaning,
  notes,
  badgeLabel = 'Mock',
  copyLabel = 'Copy phrase',
  copiedLabel = 'Phrase ready',
  isCopied = false,
  isSaved = false,
  onCopy,
  onSave,
  onToggleSave,
  saveLabel = 'Save phrase',
  unsaveLabel = 'Remove saved',
  sourceModuleLabel,
  style,
}: PhraseCardProps) {
  const saveAction = onToggleSave ?? onSave;

  return (
    <AppCard style={[styles.card, style]}>
      <View style={styles.header}>
        <View style={styles.titleBlock}>
          {categoryLabel ? <Text style={styles.eyebrow}>{categoryLabel}</Text> : null}
          <Text style={styles.title}>{title}</Text>
        </View>
        {badgeLabel ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badgeLabel}</Text>
          </View>
        ) : null}
        {sourceModuleLabel ? (
          <View style={[styles.badge, styles.sourceBadge]}>
            <Text style={styles.badgeText}>{sourceModuleLabel}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.phraseBlock}>
        <Text style={styles.fieldLabel}>Japanese</Text>
        <Text selectable style={styles.japanesePhrase}>
          {japanese}
        </Text>
      </View>

      <View style={styles.phraseBlock}>
        <Text style={styles.fieldLabel}>Romaji</Text>
        <Text selectable style={styles.description}>
          {romaji}
        </Text>
      </View>

      <View style={styles.phraseBlock}>
        <Text style={styles.fieldLabel}>Meaning</Text>
        <Text style={styles.description}>{englishMeaning}</Text>
        {taglishMeaning ? <Text style={styles.taglishMeaning}>{taglishMeaning}</Text> : null}
      </View>

      {notes ? <InfoBanner variant="info" title="Note" description={notes} style={styles.noteBanner} /> : null}

      <View style={styles.actions}>
        {onCopy ? (
          <AppButton
            variant="outline"
            accessibilityHint={`Copies or prepares the Japanese phrase for ${title}`}
            onPress={onCopy}
            style={styles.actionButton}>
            {isCopied ? copiedLabel : copyLabel}
          </AppButton>
        ) : null}
        {saveAction ? (
          <AppButton
            variant={isSaved ? 'outline' : 'secondary'}
            accessibilityHint={isSaved ? `Removes the saved phrase for ${title}` : `Saves the phrase for ${title}`}
            onPress={saveAction}
            style={styles.actionButton}>
            {isSaved ? unsaveLabel : saveLabel}
          </AppButton>
        ) : null}
      </View>
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  titleBlock: {
    flex: 1,
    gap: Spacing.xs,
  },
  eyebrow: {
    color: Colors.light.primary,
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  title: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.lg,
    lineHeight: 24,
    fontWeight: '700',
  },
  description: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.md,
    lineHeight: 22,
  },
  badge: {
    minHeight: 28,
    paddingHorizontal: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.light.softYellow,
    borderRadius: 999,
  },
  sourceBadge: {
    backgroundColor: Colors.light.softBlue,
  },
  badgeText: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '700',
  },
  phraseBlock: {
    gap: Spacing.xs,
  },
  fieldLabel: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.sm,
    lineHeight: 19,
    fontWeight: '700',
  },
  japanesePhrase: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.xl,
    lineHeight: 32,
    fontWeight: '700',
  },
  taglishMeaning: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.md,
    lineHeight: 22,
    fontWeight: '600',
  },
  noteBanner: {
    padding: Spacing.md,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  actionButton: {
    flexGrow: 1,
  },
});
