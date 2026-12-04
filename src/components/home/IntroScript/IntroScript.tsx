import { InlineScript } from '../InlineScript';
import { INTRO_SCRIPT } from './script';

/* Put it above what the lights-out intro animates, so that never paints in the wrong state */
export const IntroScript = () => <InlineScript html={INTRO_SCRIPT} />;
