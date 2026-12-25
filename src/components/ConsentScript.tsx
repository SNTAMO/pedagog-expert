import { site } from '@/lib/site';
import { analyticsMode, choiceDays } from '@/lib/analyticsConfig';
import AnalyticsConsent from './AnalyticsConsent';

// The starter's public/consent.js queues history before consent. Do not load it here.
export default function ConsentScript() {
  return (
    <span id="consent-root" data-consent-counter={analyticsMode}>
      {analyticsMode !== 'off' && (
        <AnalyticsConsent mode={analyticsMode} counter={Number(site.analytics.metrikaId)}
          domain={site.domain} email={site.org.email} phone={site.org.phone.replace(/[^+\d]/g, '')}
          days={choiceDays} />
      )}
    </span>
  );
}
