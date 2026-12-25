import { site } from './site';

// Server only. A counter number alone must never start visitor tracking.
export const analyticsMode = !/^[1-9]\d+$/.test(site.analytics.metrikaId) ? 'off'
  : process.env.NODE_ENV === 'development' ? 'preview'
  : process.env.PEDAGOG_METRIKA_ENABLED === '1' ? 'live' : 'off';

export const choiceDays = 180;
