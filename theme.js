import { StyleSheet } from 'react-native';

export const colors = {
  background: '#121110',
  surface: '#1D1B19',
  raised: '#272320',
  border: '#473D35',
  text: '#FFF6EE',
  muted: '#C4B6AB',
  orange: '#FFA45D',
  ink: '#261509',
};

export const ui = StyleSheet.create({
  title: { color: colors.text, fontSize: 36, fontWeight: '800', letterSpacing: -1.3 },
  heading: { color: colors.text, fontSize: 20, fontWeight: '700' },
  eyebrow: { color: colors.orange, fontSize: 13, fontWeight: '700', letterSpacing: 0.6 },
  body: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  strong: { color: colors.text, fontSize: 15, fontWeight: '700' },
  panel: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    gap: 7,
  },
  button: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    minHeight: 48,
    paddingHorizontal: 13,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { backgroundColor: colors.orange, borderColor: colors.orange },
  primaryText: { color: colors.ink },
  pressed: { opacity: 0.78 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  group: { gap: 10 },
});
