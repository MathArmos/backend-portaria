import { Request, Response, NextFunction } from 'express';
import { OAuth2Client } from 'google-auth-library';
import { config } from '../lib/config';
import logger from '../lib/logger';

// GCR-13 — authenticates push requests (Pub/Sub / Cloud Tasks / Cloud Scheduler)
// to the worker. Every push route MUST be guarded by this so a forged anonymous
// POST cannot inject jobs. It verifies a Google-signed OIDC token whose audience
// matches PUSH_OIDC_AUDIENCE and whose verified email is PUSH_OIDC_SERVICE_ACCOUNT.
//
// The OAuth2Client is injectable for unit tests; production uses a shared default
// created lazily on first request (avoids constructing it at import time).
let sharedClient: OAuth2Client | undefined;

const getSharedClient = (): OAuth2Client => (sharedClient ??= new OAuth2Client());

export const createOidcPushAuth = (client?: OAuth2Client) => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing or invalid authorization header' });
      return;
    }

    const idToken = authHeader.slice(7);

    try {
      const oauthClient = client ?? getSharedClient();

      const ticket = await oauthClient.verifyIdToken({
        idToken,
        audience: config.pushOidc.audience,
      });

      const payload = ticket.getPayload();

      const authorized =
        !!payload &&
        payload.email === config.pushOidc.serviceAccount &&
        payload.email_verified === true;

      if (!authorized) {
        logger.warn(
          { event: 'oidc_push_unauthorized', email: payload?.email },
          '[OIDCPush] Rejected: token not from the expected service account',
        );
        res.status(403).json({ error: 'Forbidden' });
        return;
      }

      next();
    } catch (err) {
      logger.warn(
        { event: 'oidc_push_verify_failed', message: (err as Error).message },
        '[OIDCPush] Token verification failed',
      );
      res.status(401).json({ error: 'Invalid or expired push token' });
      return;
    }
  };
};

export const oidcPushAuth = createOidcPushAuth();

export default oidcPushAuth;
