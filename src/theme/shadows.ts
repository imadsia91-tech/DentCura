import { Platform } from 'react-native';

/**
 * Soft shadows tinted toward the brand's dark teal rather than flat black, so cards look lifted
 * instead of outlined. `elevation` covers Android (where shadow* props are ignored); the shadow*
 * props cover iOS.
 */
export const shadow = {
  card: Platform.select({
    ios: {
      shadowColor: '#0c2b27',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 12,
    },
    android: { elevation: 2 },
    default: {},
  }),
  raised: Platform.select({
    ios: {
      shadowColor: '#0c2b27',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.14,
      shadowRadius: 16,
    },
    android: { elevation: 5 },
    default: {},
  }),
} as const;
