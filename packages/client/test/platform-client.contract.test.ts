import { fakePlatform, KIT_PLATFORM, platformContract } from '@tutors-ai/testing';
import { createPlatformClient } from '../src/index.ts';

// One kit, both ways of reaching the platform: this is what lets a host move between them.
platformContract('the core in one process', { platform: () => fakePlatform(KIT_PLATFORM).platform });
platformContract('the client over HTTP', { platform: () => createPlatformClient(fakePlatform(KIT_PLATFORM)) });
